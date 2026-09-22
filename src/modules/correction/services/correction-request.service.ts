import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CorrectionRequest } from '../entities/correction-request.entity';
import { CorrectionRequestMessage } from '../entities/correction-request-message.entity';
import { Application } from '../../applications/entities/application.entity';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CorrectionMessageSenderType,
  CorrectionRequestStatus,
} from '../enums/correction-request.enum';
import { CorrectionRequestAttachments } from '../entities/correction-request-file.entity';
import {
  AddMessageDto,
  AdminChangeStatusDto,
  AdminReplyCorrectionRequestDto,
  CreateCorrectionRequestDto,
} from '../dto/correction-request.dto';
import { FilesService } from '../../files/services/files.service';
import { FileCategory } from '../../files/enums/file-category.enum';
import { generateCorrectionTicketNumber } from '../../../utils/ticke-generator.util';

// ADJUST: import your real Application entity + notification services
// import { NotificationService } from '../../notifications/notification.service';
// import { MailService } from '../../mail/mail.service';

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
    // files: UploadedFileInfo[],
    files: Express.Multer.File[],
  ): Promise<CorrectionRequest> {
    const { subject, category, description } = dto;
    await this.assertOwnsApplication(applicationId, studentUserId);
    const ticketNumber = await generateCorrectionTicketNumber();
    return this.dataSource.transaction(async (manager) => {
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
          newStatus: null, // initial submission isn't itself a "transition" — status starts at SUBMITTED by default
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
        // 3. Persist mappings within transaction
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
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
    });
    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);
    await this.assertOwnsApplication(request.applicationId, studentUserId);
    if (request.status === CorrectionRequestStatus.CLOSED) {
      throw new BadRequestException(
        'This request is closed and can no longer receive new messages',
      );
    }

    // Student posting a follow-up to a FIXED/REJECTED ticket implicitly
    // disputes the outcome — reopen to UNDER_REVIEW automatically, logged
    // on the message itself just like an explicit admin status change.
    const shouldReopen =
      request.status === CorrectionRequestStatus.FIXED ||
      CorrectionRequestStatus.REJECTED;

    return this.dataSource.transaction(async (manager) => {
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

  // -----------------------------------------------------------------------
  // Admin-facing
  // -----------------------------------------------------------------------

  async listForAdmin(
    filters: { status?: CorrectionRequestStatus },
    page = 1,
    limit = 25,
  ) {
    const qb = this.requestRepo.createQueryBuilder('request');
    if (filters.status)
      qb.andWhere('request.status = :status', { status: filters.status });

    // if (filters.assignedAdminId) {
    //   qb.andWhere('request.AssignedAdminId = :assignAdminId', {
    //     assignedAdminId: filters.assignedAdminId,
    //   });
    // }
    qb.orderBy('request.last_activity_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  async getThreadForAdmin(requestId: string) {
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
      relations: ['messages', 'messages.attachments'],
      order: { messages: { createdAt: 'ASC' } },
    });
    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);
    return request;
  }

  /**
   * Admin replies, optionally changing status in the same atomic action
   * (e.g. "Fixed — corrected DOB per Aadhaar" posts a message AND
   * transitions to FIXED together). Passing no status just adds a message
   * without a state transition — e.g. asking a clarifying question while
   * leaving the ticket UNDER_REVIEW.
   */

  async addAdminMessage(
    requestId: string,
    adminUserId: string,
    dto: AdminReplyCorrectionRequestDto,
    files: Express.Multer.File[],
  ): Promise<CorrectionRequestMessage> {
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
    });

    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);
    if (request.status === CorrectionRequestStatus.CLOSED) {
      throw new BadRequestException(
        'This request is closed and can no longer receive new messages',
      );
    }
    let previousStatus: CorrectionRequestStatus | null = null;
    if (dto.status) {
      this.assertValidTransition(request.status, dto.status);
      previousStatus = request.status;
    }

    return this.dataSource.transaction(async (manager) => {
      const message = await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: requestId,
          senderType: CorrectionMessageSenderType.ADMIN,
          senderId: adminUserId,
          body: dto.body,
          previousStatus,
          newStatus: dto.status ?? null,
        }),
      );

      if (files.length > 0) {
        // await manager.save(
        //   files.map((file) =>
        //     manager.create(CorrectionRequestAttachments, {
        //       messageId: message.id,
        //       ...file,
        //     }),
        //   ),
        // );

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
          assignedAdminId: adminUserId,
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
    adminUserId: string,
    dto: AdminChangeStatusDto,
  ): Promise<CorrectionRequest> {
    const { status: newStatus, remarks } = dto;
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
    });
    if (!request)
      throw new NotFoundException(`Correction request ${requestId} not found`);

    this.assertValidTransition(request.status, newStatus);

    return this.dataSource.transaction(async (manager) => {
      const previousStatus = request.status;
      await manager.save(
        manager.create(CorrectionRequestMessage, {
          correctionRequestId: requestId,
          senderType: CorrectionMessageSenderType.ADMIN,
          senderId: adminUserId,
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
          lastActivityAt: new Date(),
          assignedAdminId: adminUserId,
        },
      );
      return await manager.findOneByOrFail(CorrectionRequest, {
        id: request.id,
      });
    });
  }
  // -----------------------------------------------------------------------
  // Internal
  // -----------------------------------------------------------------------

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
  ): Promise<void> {
    const application = await this.applicationRepo.findOne({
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
