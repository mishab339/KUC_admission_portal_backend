import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { OptionChangeRequest } from '../entities/option-correction-request.entity';
import { OptionRequestStatus } from '../enums/option-correction-request.enum';
import { requireCorrectionReviewer } from './correction-review-permissions';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { applyApplicationCorrection } from './apply-application-correction';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { applyCorrectionQueue, correctionQueues } from './correction-queues';
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import { CorrectionRequestMessage } from '@/modules/correction/entities/correction-request-message.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CorrectionMessageSenderType,
  CorrectionRequestCategory,
  CorrectionRequestStatus,
} from '@/modules/correction/enums/correction-request.enum';
import { CorrectionRequestAttachments } from '@/modules/correction/entities/correction-request-file.entity';
import {
  AddMessageDto,
  AdminChangeStatusDto,
  AdminReplyCorrectionRequestDto,
  CreateCorrectionRequestDto,
} from '@/modules/correction/dto/correction-request.dto';
import { FilesService } from '@/modules/files/services/files.service';
import { FileCategory } from '@/modules/files/enums/file-category.enum';
import { generateCorrectionTicketNumber } from '@/utils/ticke-generator.util';

// ADJUST: import your real Application entity + notification services
// import { NotificationService } from '@/modules/notifications/notification.service';
// import { MailService } from '@/modules/mail/mail.service';

interface UploadedFileInfo {
  originalFileName: string;
  storedFileName: string;
  filePath: string;
  mimeType: string;
  fileSizeBytes: number;
}
@Injectable()
export class CorrectionRequestService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(CorrectionRequest)
    private readonly requestRepo: Repository<CorrectionRequest>,
    @InjectRepository(CorrectionRequestMessage)
    private readonly messageRepo: Repository<CorrectionRequestMessage>,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    // private readonly notificationService: NotificationService, // ADJUST: wire your existing notification service
    // private readonly mailService: MailService,

    private readonly fileService: FilesService,
  ) {}

  async createRequest(
    applicationId: string,
    studentUserId: string,
    dto: CreateCorrectionRequestDto,
    files: Express.Multer.File[],
  ): Promise<CorrectionRequest> {
    const { subject, category, description } = dto;
    await this.assertOwnsApplication(applicationId, studentUserId);
    this.validateCorrectionImages(category, files);
    const ticketNumber = await generateCorrectionTicketNumber();
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const now = new Date();
      const request = await manager.save(
        manager.create(CorrectionRequest, {
          applicationId,
          ticketNumber,
          subject,
          category,
          status: CorrectionRequestStatus.SUBMITTED,
          lastActivityAt: now,
        }),
      );

      const message = await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: request.id,
          senderType: CorrectionMessageSenderType.STUDENT,
          senderId: studentUserId,
          body: description,
          previousStatus: null,
          newStatus: null,
        }),
      );

      if (files?.length > 0) {
        const uploadedFile = await Promise.all(
          files.map((file) =>
            this.fileService.uploadFile(
              file,
              FileCategory.CORRECTION,
              undefined,
              manager,
            ),
          ),
        );

        const attachmentEntities = uploadedFile.map((file) =>
          manager.create(CorrectionRequestAttachments, {
            messageId: message.id,
            fileId: file.id,
          }),
        );
        await manager.save(CorrectionRequestAttachments, attachmentEntities);
      }
      // ADJUST: notify admins a new correction request came in
      // await this.notificationService.notifyRole('admin', { type: 'CORRECTION_REQUEST_CREATED', requestId: request.id });
      return request;
    });
  }

  async addStudentMessage(
    requestId: string,
    studentUserId: string,
    dto: AddMessageDto,
    files?: Express.Multer.File[],
  ): Promise<CorrectionRequestMessage> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const request = await manager.findOne(CorrectionRequest, {
        lock: { mode: 'pessimistic_write' },
        where: { id: requestId },
      });
      if (!request)
        throw new NotFoundException(
          `Correction request ${requestId} not found`,
        );
      await this.assertOwnsApplication(
        request.applicationId,
        studentUserId,
        manager,
      );
      if (request.status === CorrectionRequestStatus.CLOSED) {
        throw new BadRequestException(
          'This request is closed and can no longer receive new messages',
        );
      }

      this.validateCorrectionImages(request.category, files);
      const shouldReopen =
        request.status === CorrectionRequestStatus.FIXED ||
        request.status === CorrectionRequestStatus.REJECTED;

      const previousStatus = request.status;
      const newStatus = shouldReopen
        ? CorrectionRequestStatus.UNDER_REVIEW
        : null;

      const message = await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: requestId,
          senderType: CorrectionMessageSenderType.STUDENT,
          senderId: studentUserId,
          body: dto.body,
          previousStatus: newStatus ? previousStatus : null,
          newStatus,
        }),
      );
      if (files && files.length > 0) {
        const uploadedFile = await Promise.all(
          files.map((file) =>
            this.fileService.uploadFile(
              file,
              FileCategory.CORRECTION,
              undefined,
              manager,
            ),
          ),
        );

        const attachmentEntities = uploadedFile.map((file) =>
          manager.create(CorrectionRequestAttachments, {
            messageId: message.id,
            fileId: file.id,
          }),
        );

        await manager.save(CorrectionRequestAttachments, attachmentEntities);
      }

      await manager.update(
        CorrectionRequest,
        { id: requestId },
        {
          lastActivityAt: new Date(),
          ...(newStatus ? { status: newStatus } : {}),
        },
      );

      // ADJUST: notify the assigned admin (or admin role broadly)
      return message;
    });
  }

  async listForStudent(
    applicationId: string,
    studentUserId: string,
  ): Promise<CorrectionRequest[]> {
    await this.assertOwnsApplication(applicationId, studentUserId);
    return this.requestRepo.find({
      where: { applicationId },
      order: { lastActivityAt: 'DESC' },
    });
  }

  async getThreadForStudent(
    requestId: string,
    studentUserId: string,
  ): Promise<CorrectionRequest> {
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
      relations: ['messages', 'messages.attachments'],
      order: { messages: { createdAt: 'ASC' } },
    });
    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);

    await this.assertOwnsApplication(request.applicationId, studentUserId);
    return request;
  }

  async pendingCounts() {
    const types = [String(ApplicationType.UG), 'UG'];
    const [corrections, optionChanges] = await Promise.all([
      this.requestRepo
        .createQueryBuilder('request')
        .innerJoin('request.application', 'application')
        .where('application.applicationType IN (:...types)', { types })
        .andWhere('request.status IN (:...statuses)', {
          statuses: [
            CorrectionRequestStatus.SUBMITTED,
            CorrectionRequestStatus.UNDER_REVIEW,
          ],
        })
        .getCount(),
      this.dataSource
        .createQueryBuilder(OptionChangeRequest, 'request')
        .innerJoin('request.application', 'application')
        .where('application.applicationType IN (:...types)', { types })
        .andWhere('request.status = :status', {
          status: OptionRequestStatus.PENDING_ADMIN_APPROVAL,
        })
        .getCount(),
    ]);
    return { corrections, optionChanges };
  }

  async listForAdmin(
    filters: { status?: CorrectionRequestStatus; search?: string; profileApplicationNumber?: string; marksApplicationNumber?: string },
    page = 1,
    limit = 25,
  ) {
    const queue = filters.status && correctionQueues.includes(filters.status) ? filters.status : undefined;
    if (page < 1 || limit < 1 || limit > 100 || !Number.isSafeInteger(page * limit) ||
        (filters.search !== undefined && typeof filters.search !== 'string') ||
        (filters.status && !queue && !Object.values(CorrectionRequestStatus).includes(filters.status))) {
      throw new BadRequestException('Invalid ticket filters or pagination');
    }
    const query = this.requestRepo.createQueryBuilder('request')
      .innerJoin('request.application', 'application')
      .addSelect(['application.id', 'application.applicationNumber']);
    const marksOnly = filters.marksApplicationNumber !== undefined;
    if (marksOnly && filters.profileApplicationNumber !== undefined)
      throw new BadRequestException('Choose either profile or marks corrections');
    if (marksOnly || filters.profileApplicationNumber !== undefined) {
      const applicationNumber = marksOnly ? filters.marksApplicationNumber : filters.profileApplicationNumber;
      if (typeof applicationNumber !== 'string' || !applicationNumber.trim())
        throw new BadRequestException('Enter an application number');
      query.andWhere('application.applicationNumber = :applicationNumber', { applicationNumber: applicationNumber.trim() })
        .andWhere('application.applicationType IN (:...types)', { types: [String(ApplicationType.UG), 'UG'] })
        .andWhere('request.category IN (:...categories)', {
          categories: marksOnly ? [CorrectionRequestCategory.MARKS_CORRECTION] : [
            CorrectionRequestCategory.PERSONAL_DETAILS,
            CorrectionRequestCategory.CONTACT_DETAILS,
            CorrectionRequestCategory.OTHER,
          ],
        });
    }
    const search = filters.search?.trim().toLowerCase();
    if (search) {
      query.andWhere(
        '(LOCATE(:search, LOWER(request.ticketNumber)) > 0 OR ' +
        'LOCATE(:search, LOWER(application.applicationNumber)) > 0 OR ' +
        'LOCATE(:search, LOWER(request.subject)) > 0)',
        { search },
      );
    }
    const counts = await query.clone()
      .select('request.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('request.status')
      .getRawMany<{ status: CorrectionRequestStatus; count: string }>();
    let totalTickets = 0;
    let unresolved = 0;
    for (const row of counts) {
      totalTickets += Number(row.count);
      if ([CorrectionRequestStatus.SUBMITTED, CorrectionRequestStatus.UNDER_REVIEW].includes(row.status)) {
        unresolved += Number(row.count);
      }
    }
    if (queue) applyCorrectionQueue(query, queue);
    else if (filters.status) query.andWhere('request.status = :status', { status: filters.status });
    const items = await query.orderBy('request.lastActivityAt', 'DESC')
      .addOrderBy('request.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    const total = queue ? await query.clone().skip(undefined).take(undefined).getCount() : filters.status
      ? Number(counts.find(row => row.status === filters.status)?.count ?? 0)
      : totalTickets;
    return { items, total, page, limit, totalTickets, unresolved };
  }

  async getAttachment(requestId: string, attachmentId: string) {
    const attachment = await this.dataSource.manager.findOne(CorrectionRequestAttachments, {
      where: { id: attachmentId, message: { correctionRequestId: requestId } },
      relations: { file: true },
    });
    const file = attachment?.file;
    if (!file || file.category !== FileCategory.CORRECTION ||
        !['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'].includes(file.fileType)) {
      throw new NotFoundException('Supporting file unavailable');
    }
    return file;
  }

  async getThreadForAdmin(requestId: string, canViewApplication: boolean, canViewDocuments: boolean) {
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
      relations: ['messages', 'messages.attachments'],
      order: { messages: { createdAt: 'ASC' } },
    });
    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);
    const documentRequest = request.category === CorrectionRequestCategory.PHOTO_SIGNATURE ||
      request.category === CorrectionRequestCategory.CATEGORY_CERTIFICATE;
    const canViewChanges = documentRequest ? canViewDocuments : canViewApplication;
    for (const message of request.messages) {
      if (!canViewDocuments) message.attachments = [];
      if (!canViewChanges && message.newStatus === CorrectionRequestStatus.FIXED)
        message.body = 'Correction applied. Additional permission is required to view the changes.';
    }
    return request;
  }

  async addReviewerMessage(
    requestId: string,
    reviewerUserId: string,
    dto: AdminReplyCorrectionRequestDto,
    files: Express.Multer.File[],
  ): Promise<CorrectionRequestMessage> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const request = await manager.findOne(CorrectionRequest, {
        lock: { mode: 'pessimistic_write' },
        where: { id: requestId },
      });

      if (!request)
        throw new NotFoundException(
          `Correction request ${requestId} not found`,
        );
      if (request.status === CorrectionRequestStatus.CLOSED) {
        throw new BadRequestException(
          'This request is closed and can no longer receive new messages',
        );
      }
      await requireCorrectionReviewer(manager, reviewerUserId, dto.status);
      let previousStatus: CorrectionRequestStatus | null = null;
      if (dto.status === CorrectionRequestStatus.FIXED)
        throw new BadRequestException(
          'Apply the correction through the status endpoint',
        );
      if (dto.status) {
        this.assertValidTransition(request.status, dto.status);
        previousStatus = request.status;
      }

      const message = await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: requestId,
          senderType: CorrectionMessageSenderType.ADMIN,
          senderId: reviewerUserId,
          body: dto.body,
          previousStatus,
          newStatus: dto.status ?? null,
        }),
      );

      if (files?.length > 0) {
        const uploadedFile = await Promise.all(
          files.map((file) =>
            this.fileService.uploadFile(
              file,
              FileCategory.CORRECTION,
              undefined,
              manager,
            ),
          ),
        );

        const attachmentEntities = uploadedFile.map((file) =>
          manager.create(CorrectionRequestAttachments, {
            messageId: message.id,
            fileId: file.id,
          }),
        );

        await manager.save(CorrectionRequestAttachments, attachmentEntities);
      }
      await manager.update(
        CorrectionRequest,
        { id: requestId },
        {
          lastActivityAt: new Date(),
          assignedAdminId: reviewerUserId,
          ...(dto.status ? { status: dto.status } : {}),
        },
      );

      // ADJUST: notify the student of the reply / status change
      // await this.notificationService.notifyUser(request.applicationId, { type: 'CORRECTION_REQUEST_REPLIED', requestId });

      return message;
    });
  }

  async changeStatus(
    requestId: string,
    reviewerUserId: string,
    dto: AdminChangeStatusDto,
  ): Promise<CorrectionRequest> {
    const newStatus = dto.status;
    let remarks = dto.remarks;
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const request = await manager.findOne(CorrectionRequest, {
        lock: { mode: 'pessimistic_write' },
        where: { id: requestId },
      });
      if (!request)
        throw new NotFoundException(
          `Correction request ${requestId} not found`,
        );

      await requireCorrectionReviewer(manager, reviewerUserId, newStatus, dto.correction);
      this.assertValidTransition(request.status, newStatus);

      if (newStatus === CorrectionRequestStatus.FIXED) {
        if (
          request.status !== CorrectionRequestStatus.UNDER_REVIEW ||
          !dto.correction
        )
          throw new BadRequestException(
            'Review the request and supply the corrected values',
          );
        const changes = await applyApplicationCorrection(
          manager,
          request,
          dto.correction,
        );
        remarks = JSON.stringify({ remarks, ...changes });
      } else if (dto.correction)
        throw new BadRequestException('Corrections require fixed status');

      const previousStatus = request.status;
      await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: requestId,
          senderType: CorrectionMessageSenderType.ADMIN,
          senderId: reviewerUserId,
          body: remarks ?? `Status changed to ${newStatus}`,
          previousStatus,
          newStatus,
        }),
      );
      await manager.update(
        CorrectionRequest,
        { id: requestId },
        {
          status: newStatus,
          reviewedAt: new Date(),
          lastActivityAt: new Date(),
          assignedAdminId: reviewerUserId,
        },
      );
      return await manager.findOneByOrFail(CorrectionRequest, {
        id: request.id,
      });
    });
  }

  private validateCorrectionImages(
    category: CorrectionRequestCategory,
    files?: Express.Multer.File[],
  ) {
    if (category !== CorrectionRequestCategory.PHOTO_SIGNATURE) return;
    for (const file of files ?? []) {
      if (
        file.size > 2 * 1024 * 1024 ||
        !['image/jpeg', 'image/jpg', 'image/png'].includes(file.mimetype)
      )
        throw new BadRequestException(
          'Use JPEG or PNG files up to 2 MB for photos and signatures',
        );
    }
  }

  private assertValidTransition(
    from: CorrectionRequestStatus,
    to: CorrectionRequestStatus,
  ): void {
    if (from === to) return;
    const allowed = ALLOWED_STATUS_TRANSITIONS[from];
    if (!allowed.includes(to)) {
      throw new BadRequestException(
        `Cannot transition a correction request from "${from}" to "${to}"`,
      );
    }
  }
  private async assertOwnsApplication(
    applicationId: string,
    studentUserId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<void> {
    const application = await manager.findOne(Application, {
      where: { id: applicationId },
    });
    if (!application) {
      throw new NotFoundException(`Application ${applicationId} not found`);
    }
    if ((application as any).userId !== studentUserId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }
  }
}
