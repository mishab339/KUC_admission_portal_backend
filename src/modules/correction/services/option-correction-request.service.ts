import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import {
  OptionChangeStatus,
  OptionRequestStatus,
} from '@/modules/correction/enums/option-correction-request.enum';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { DataSource, Repository } from 'typeorm';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  AdminReviewDto,
  CreateOptionEditRequestDto,
} from '@/modules/correction/dto/request-option-edit.dto';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { generateOptionEditRequestTicketNumber } from '@/utils/ticke-generator.util';
import { ApplicantOptionService } from '@/modules/applicant-option/services/applicant-option.service';
import { Application } from '@/modules/applications/entities/application.entity';
import { SystemSettingsService } from '@/modules/system-settings/services/system-settings.service';
import { SettingKey } from '@/modules/system-settings/enums/system-settings.enum';

@Injectable()
export class OptionCorrectionRequestService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly optionService: ApplicantOptionService,
    private readonly settingsService: SystemSettingsService,

    @InjectRepository(OptionChangeRequest)
    private readonly optionChangeRepo: Repository<OptionChangeRequest>,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
  ) {}

  async requestOptionEdit(
    applicationId: string,
    dto: CreateOptionEditRequestDto,
  ): Promise<OptionChangeRequest> {

    return await this.dataSource.transaction(async (manager) => {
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

      const currentOptions = await manager.find(ApplicantOption, {
        where: { applicationId },
        order: { priorityIfActive: 'ASC' },
      });

      if (!currentOptions || currentOptions.length === 0) {
        throw new NotFoundException(
          'No submitted options found for this application.',
        );
      }
      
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

  async listForStudent(
    applicationId: string,
    studentUserId: string,
  ): Promise<OptionChangeRequest[]> {
    await this.assertOwnsApplication(applicationId, studentUserId);
    return this.optionChangeRepo.find({
      where: { applicationId },
      order: { createdAt: 'DESC' },
    });
  }

  async listForAdmin(status?: OptionChangeStatus, page = 1, pageSize = 25) {
    const qb = this.optionChangeRepo.createQueryBuilder('r');
    if (status) qb.andWhere('r.status = :status', { status });
    qb.orderBy('r.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, pageSize };
  }

  //   async approve(requestId: string, adminUserId: string, dto: ReviewOptionEditRequestDto): Promise<OptionEditRequest> {
  //   await this.getPendingOrThrow(requestId);
  //   await this.requestRepo.update(
  //     { id: requestId },
  //     {
  //       status: OptionEditRequestStatus.APPROVED,
  //       reviewedBy: adminUserId,
  //       reviewedAt: new Date(),
  //       reviewRemarks: dto.remarks ?? null,
  //       windowId: dto.windowId ?? null,
  //     },
  //   );
  //   return this.requestRepo.findOneByOrFail({ id: requestId });
  // }

  // async reject(
  //   requestId: string,
  //   adminUserId: string,
  //   dto: ReviewOptionEditRequestDto,
  // ): Promise<OptionEditRequest> {
  //   await this.getPendingOrThrow(requestId);
  //   await this.requestRepo.update(
  //     { id: requestId },
  //     {
  //       status: OptionEditRequestStatus.REJECTED,
  //       reviewedBy: adminUserId,
  //       reviewedAt: new Date(),
  //       reviewRemarks: dto.remarks ?? null,
  //     },
  //   );
  //   return this.requestRepo.findOneByOrFail({ id: requestId });
  // }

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
        request.approvedBy = adminId;
        request.approvedAt = new Date();
      } else {
        request.status = OptionRequestStatus.REJECTED;
        request.adminRejectionReason =
          dto.rejectionReason ?? 'Rejected by administrator';
      }

      return await manager.save(OptionChangeRequest, request);
    });
  }

  async updateLiveOptions(
    application: Application,
    userId: string,
    dto: UploadApplicantOptionsDto,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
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
      await this.optionService.submitOptions(application, userId, dto);
    });
  }

  async lockAndSubmitOptions(
    applicationId: string,
  ): Promise<OptionChangeRequest> {
    await this.assertCorrectionWindowIsActive();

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

  async getStudentDynamicStatus(applicationId: string): Promise<{
    isWindowOpen: boolean;
    isAdminApproved: boolean;
    canEdit: boolean;
    ticket: OptionChangeRequest | null;
  }> {
    const now = new Date();
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );
    const startDate = this.settingsService.getDate(
      SettingKey.OPTION_CORRECTION_START_DATE,
    );
    const endDate = this.settingsService.getDate(
      SettingKey.OPTION_CORRECTION_END_DATE,
    );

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

  private async assertCorrectionWindowIsActive(): Promise<void> {
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );
    const now = new Date();
    const startDate = this.settingsService.getDate(
      SettingKey.OPTION_CORRECTION_START_DATE,
    );
    const endDate = this.settingsService.getDate(
      SettingKey.OPTION_CORRECTION_END_DATE,
    );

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

  private async assertOwnsApplication(
    applicationId: string,
    studentUserId: string,
  ): Promise<Application> {
    const application = await this.applicationRepo.findOne({
      where: { id: applicationId },
    });
    if (!application)
      throw new NotFoundException(`Application ${applicationId} not found`);
    if ((application as any).userId !== studentUserId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }
    return application;
  }

  private async getPendingOrThrow(
    requestId: string,
  ): Promise<OptionChangeRequest> {
    const request = await this.optionChangeRepo.findOne({
      where: { id: requestId },
    });
    if (!request)
      throw new NotFoundException(`Option edit request ${requestId} not found`);
    if (request.status !== OptionRequestStatus.PENDING_ADMIN_APPROVAL) {
      throw new BadRequestException(
        `Request is already ${request.status} — cannot review it again`,
      );
    }
    return request;
  }
}
