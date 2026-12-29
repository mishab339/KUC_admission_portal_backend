import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { requireCorrectionReviewer } from './correction-review-permissions';
import { CorrectionRequestStatus } from '../enums/correction-request.enum';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { supersedeAffectedRankings } from './apply-application-correction';
import {
  lockApplication,
  requireWindow,
} from '@/modules/applications/services/application-state';
import { checkOptions } from '@/modules/applications/services/submission.service';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import {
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
import { SystemWindowService } from '@/modules/system-settings/services/system-window.service';

@Injectable()
export class OptionCorrectionRequestService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly optionService: ApplicantOptionService,
    private readonly windows: SystemWindowService,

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
      await requireOpenAdmissions(manager);
      await this.lockSubmitted(manager, applicationId);
      const existingRequest = await manager.findOne(OptionChangeRequest, {
        where: [
          { applicationId, status: OptionRequestStatus.PENDING_ADMIN_APPROVAL },
          { applicationId, status: OptionRequestStatus.UNLOCKED_FOR_EDIT },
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
        isCorrectionFeePaid: false,
        correctionFeePaymentId: '',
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

  async listUgRequests(page: number, status?: OptionRequestStatus, search = '') {
    const pageSize = 10;
    if (!Number.isSafeInteger(page * pageSize) || page < 1 || typeof search !== 'string' ||
        (status !== undefined && !Object.values(OptionRequestStatus).includes(status))) {
      throw new BadRequestException('Invalid page, status or search');
    }
    const query = this.optionChangeRepo.createQueryBuilder('request')
      .innerJoin('request.application', 'application')
      .select([
        'request.id', 'request.ticketNumber', 'request.applicationId', 'request.status',
        'request.reasonForChange', 'request.adminRejectionReason', 'request.createdAt',
        'request.updatedAt', 'application.id', 'application.applicationNumber',
      ])
      .where('application.applicationType IN (:...types)', { types: [String(ApplicationType.UG), 'UG'] });
    if (status) query.andWhere('request.status = :status', { status });
    if (search.trim()) {
      query.andWhere(
        '(LOCATE(:search, LOWER(request.ticketNumber)) > 0 OR LOCATE(:search, LOWER(application.applicationNumber)) > 0)',
        { search: search.trim().toLowerCase() },
      );
    }

    const order = status === OptionRequestStatus.PENDING_ADMIN_APPROVAL ? 'ASC' : 'DESC';
    const [items, total] = await query.orderBy('request.createdAt', order)
      .addOrderBy('request.id', order)
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items, total, page, pageSize };
  }

  listPendingReviews() {
    return this.optionChangeRepo.find({
      where: { status: OptionRequestStatus.PENDING_ADMIN_APPROVAL },
      select: { id: true, ticketNumber: true, applicationId: true, reasonForChange: true, createdAt: true },
      order: { createdAt: 'ASC' },
    });
  }

  async reviewOptionRequest(
    ticketId: string,
    reviewerUserId: string,
    dto: AdminReviewDto,
  ): Promise<OptionChangeRequest> {
    return await this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      await requireCorrectionReviewer(manager, reviewerUserId,
        dto.approve ? CorrectionRequestStatus.FIXED : CorrectionRequestStatus.REJECTED);
      if (typeof dto.approve !== 'boolean')
        throw new BadRequestException('Choose approve or reject');
      const request = await manager.findOne(OptionChangeRequest, {
        where: { id: ticketId },
        lock: { mode: 'pessimistic_write' },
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
        request.approvedBy = reviewerUserId;
        request.approvedAt = new Date();
      } else {
        request.status = OptionRequestStatus.REJECTED;
        request.adminRejectionReason =
          dto.rejectionReason ?? 'Rejected by section staff';
      }

      return await manager.save(OptionChangeRequest, request);
    });
  }

  async updateLiveOptions(
    application: Application,
    userId: string,
    dto: UploadApplicantOptionsDto,
  ): Promise<void> {
    await this.optionService.submitOptions(application, userId, dto, true);
  }

  async lockAndSubmitOptions(
    applicationId: string,
  ): Promise<OptionChangeRequest> {
    return await this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      await this.lockSubmitted(manager, applicationId);
      const activeRequest = await manager.findOne(OptionChangeRequest, {
        lock: { mode: 'pessimistic_write' },
        where: { applicationId, status: OptionRequestStatus.UNLOCKED_FOR_EDIT },
      });

      if (!activeRequest) {
        throw new NotFoundException('No active edit session found to submit.');
      }

      await checkOptions(manager, applicationId, true);
      const currentOptions = await manager.find(ApplicantOption, {
        where: { applicationId, isActive: true },
      });
      const originalPriorities = new Map<string, number>();
      for (const option of activeRequest.originalOptionsSnapshot) {
        if (option.isActive)
          originalPriorities.set(option.collegeCourseId, option.priorityNumber);
      }
      const changedCourses: string[] = [];
      for (const option of currentOptions) {
        if (
          originalPriorities.get(option.collegeCourseId) !==
          option.priorityNumber
        )
          changedCourses.push(option.collegeCourseId);
        originalPriorities.delete(option.collegeCourseId);
      }
      // Remaining entries are removed preferences.
      await supersedeAffectedRankings(manager, [
        ...changedCourses,
        ...originalPriorities.keys(),
      ]);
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
    const { canEdit, ticket } =
      await this.getStudentDynamicStatus(applicationId);
    return { canEdit, ticket };
  }

  async getStudentDynamicStatus(applicationId: string): Promise<{
    isWindowOpen: boolean;
    isAdminApproved: boolean;
    canEdit: boolean;
    ticket: OptionChangeRequest | null;
  }> {
    const isWindowOpen = await this.windows.isWindowActive(
      WindowType.OPTION_EDIT,
    );
    const app = await this.dataSource.manager.findOneBy(Application, {
      id: applicationId,
    });
    const ticket = await this.dataSource
      .getRepository(OptionChangeRequest)
      .findOne({ where: { applicationId }, order: { createdAt: 'DESC' } });

    const isAdminApproved =
      ticket?.status === OptionRequestStatus.UNLOCKED_FOR_EDIT;

    const canEdit =
      isAdminApproved &&
      isWindowOpen &&
      !!ticket?.approvedBy &&
      !!ticket.approvedAt &&
      !!app?.isLocked &&
      !app.isFrozen &&
      !!app.submittedAt &&
      app.status === ApplicationStatus.SUBMITTED;

    return {
      isWindowOpen,
      isAdminApproved,
      canEdit,
      ticket,
    };
  }

  private async lockSubmitted(
    manager: import('typeorm').EntityManager,
    applicationId: string,
  ) {
    const app = await lockApplication(manager, { id: applicationId });
    await requireWindow(manager, WindowType.OPTION_EDIT);
    if (
      app.isFrozen ||
      !app.isLocked ||
      !app.submittedAt ||
      app.status !== ApplicationStatus.SUBMITTED
    )
      throw new ForbiddenException('A submitted application is required');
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
