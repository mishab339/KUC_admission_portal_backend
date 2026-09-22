import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OptionChangeRequest } from '../entities/option-change-request.entity';
import { OptionRequestStatus } from '../enums/option-change.enum';
import { ApplicantOption } from '../../applicant-option/entities/applicant-option.entity';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  AdminReviewDto,
  RequestOptionEditDto,
} from '../dto/request-option-edit.dto';
import { UploadApplicantOptionsDto } from '../../applicant-option/dto/save-opton.dto';
import { generateOptionEditRequestTicketNumber } from '../../../utils/ticke-generator.util';
import { ApplicantOptionService } from '../../applicant-option/services/applicant-option.service';
import { Application } from '../../applications/entities/application.entity';
import { SystemSettingsService } from '../../system-settings/system-settings.service';

@Injectable()
export class OptionChangesService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly optionService: ApplicantOptionService,
    private readonly settingsService: SystemSettingsService,
  ) {}

  /**
   * STEP 1: Student requests permission to edit options.
   * Snapshots current options and creates a tracking request.
   */
  async requestOptionEdit(
    applicationId: string,
    dto: RequestOptionEditDto,
  ): Promise<OptionChangeRequest> {
    return await this.dataSource.transaction(async (manager) => {
      // Check for existing active edit requests
      const existingRequest = await manager.findOne(OptionChangeRequest, {
        where: [
          { applicationId, status: OptionRequestStatus.PENDING_ADMIN_APPROVAL },
          { applicationId, status: OptionRequestStatus.COMPLETED_AND_LOCKED },
        ],
      });

      if (existingRequest) {
        throw new ConflictException(
          `An active edit request already exists for this application (Ticket: ${existingRequest.ticketNumber}).`,
        );
      }
      // Fetch current live options from your EXISTING table
      const currentOptions = await manager.find(ApplicantOption, {
        where: { applicationId },
        order: { priorityIfActive: 'ASC' },
      });

      if (!currentOptions || currentOptions.length === 0) {
        throw new NotFoundException(
          'No submitted options found for this application.',
        );
      }

      // Create snapshot & create request ticket
      const request = manager.create(OptionChangeRequest, {
        ticketNumber: generateOptionEditRequestTicketNumber('OPT'),
        applicationId,
        isCorrectionFeePaid: true,
        correctionFeePaymentId: 'abc',
        status: OptionRequestStatus.PENDING_ADMIN_APPROVAL,
        originalOptionsSnapshot: currentOptions, // JSON snapshot
        reasonForChange: dto.reason ?? 'Option correction requested by student',
      });

      return await manager.save(OptionChangeRequest, request);
    });
  }

  async reviewOptionRequest(
    ticketId: string,
    adminId: string,
    dto: AdminReviewDto,
  ): Promise<OptionChangeRequest> {
    return await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(OptionChangeRequest, {
        where: { id: ticketId },
      });

      if (
        !request ||
        request.status !== OptionRequestStatus.PENDING_ADMIN_APPROVAL
      ) {
        throw new BadRequestException(
          'Request is not in a pending review state.',
        );
      }

      if (dto.approve) {
        request.status = OptionRequestStatus.UNLOCKED_FOR_EDIT; // Unlocks edit form for student
        request.approvedByAdminId = adminId;
        request.approvedAt = new Date();
      } else {
        request.status = OptionRequestStatus.REJECTED;
        request.adminRejectionReason =
          dto.rejectionReason ?? 'Rejected by administrator';
      }

      return await manager.save(OptionChangeRequest, request);
    });
  }
  /**
   * STEP 2: Student updates their existing options table directly.
   */
  async updateLiveOptions(
    application: Application,
    userId: string,
    dto: UploadApplicantOptionsDto,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      // Verify an active UNLOCKED request exists
      const activeRequest = await manager.findOne(OptionChangeRequest, {
        where: {
          applicationId: application.id,
          status: OptionRequestStatus.UNLOCKED_FOR_EDIT,
        },
      });

      if (!activeRequest) {
        throw new ForbiddenException(
          'Option editing is locked. Your request must be approved by an administrator before editing.',
        );
      }
      // Overwrite/re-populate your existing student_options table
      // await manager.delete(ApplicantOption, { applicationId });

      // const updatedOptions = dto.options.map((opt) =>
      //   manager.create(ApplicantOption, {
      //     applicationId,
      //     collegeCourseId: opt.collegeCourseId,
      //     preferenceOrder: opt.priorityNumber,
      //   }),
      // );
      await this.optionService.submitOptions(application, userId, dto);
    });
  }

  /**
   * STEP 3: Student finishes editing and locks their choices.
   */
  async lockAndSubmitOptions(
    applicationId: string,
  ): Promise<OptionChangeRequest> {
    return await this.dataSource.transaction(async (manager) => {
      const activeRequest = await manager.findOne(OptionChangeRequest, {
        where: { applicationId, status: OptionRequestStatus.UNLOCKED_FOR_EDIT },
      });

      if (!activeRequest) {
        throw new NotFoundException('No active edit session found to submit.');
      }

      activeRequest.status = OptionRequestStatus.COMPLETED_AND_LOCKED;
      const savedRequest = await manager.save(
        OptionChangeRequest,
        activeRequest,
      );

      // (Optional) Emit event for rank list recalculation or SMS notification
      // this.eventEmitter.emit('options.corrected', { applicationId });

      return savedRequest;
    });
  }

  /**
   * Fetch current edit ticket status for frontend UI state
   */
  async getRequestStatus(
    applicationId: string,
  ): Promise<{ canEdit: boolean; ticket: OptionChangeRequest | null }> {
    const ticket = await this.dataSource
      .getRepository(OptionChangeRequest)
      .findOne({
        where: { applicationId },
        order: { createdAt: 'DESC' },
      });

    const canEdit = ticket?.status === OptionRequestStatus.UNLOCKED_FOR_EDIT;

    return { canEdit, ticket };
  }

  /**
   * Get dynamic status for Student UI Rendering
   */

  async getStudentDynamicStatus(applicationId: string): Promise<{
    isWindowOpen: boolean;
    isAdminApproved: boolean;
    canEdit: boolean; // TRUE ONLY IF both window is open AND admin approved
    ticket: OptionChangeRequest | null;
  }> {
    const now = new Date();
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );
    const startDate = this.settingsService.getDate(
      'OPTION_CORRECTION_START_DATE',
    );
    const endDate = this.settingsService.getDate('OPTION_CORRECTION_END_DATE');

    const isWindowOpen =
      isMasterToggleOn &&
      (!startDate || now >= startDate) &&
      (!endDate || now <= endDate);

    const ticket = await this.dataSource
      .getRepository(OptionChangeRequest)
      .findOne({ where: { applicationId }, order: { createdAt: 'DESC' } });

    const isAdminApproved =
      ticket?.status === OptionRequestStatus.UNLOCKED_FOR_EDIT;

    const canEdit = isAdminApproved && isWindowOpen;
    return {
      isWindowOpen,
      isAdminApproved,
      canEdit,
      ticket,
    };
  }
  // =========================PRIVATE FUNCTIONS==============
  private assertCorrectionWindowIsActive(): void {
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );
    const now = new Date();
    const startDate = this.settingsService.getDate(
      'OPTION_CORRECTION_START_DATE',
    );
    const endDate = this.settingsService.getDate('OPTION_CORRECTION_END_DATE');

    if (
      !isMasterToggleOn ||
      (startDate && now < startDate) ||
      (endDate && now > endDate)
    ) {
      throw new ForbiddenException(
        'Option correction window is closed. Edits cannot be saved.',
      );
    }
  }
}
