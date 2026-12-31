import { loadApplicationDocuments } from '@/modules/applications/services/application-checklist';
import { admissionsAreClosed, requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { ClaimRemovalService } from '@/modules/admission/services/claim-removal.service';
import { AdmissionClaim } from '@/modules/admission/dto/create-admission.dto';
import {
  lockReportingRound,
  requireReportingWindow,
  requireSeatReportingWindow,
} from '@/modules/admission/services/reporting-window';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, LessThan, Repository } from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { FilesService } from '@/modules/files/services/files.service';
import {
  DocumentType,
  FileCategory,
} from '@/modules/files/enums/file-category.enum';
import {
  DefectCategory,
  DefectItemStatus,
  DefectMemo,
  DefectMemoItem,
  DefectMemoStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';
import {
  CreateDefectMemoDto,
  ReviewDefectMemoDto,
} from '@/modules/official-documents/dto/defect-memo.dto';
import { DocumentSequenceService } from '@/modules/official-documents/services/document-sequence.service';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';
import { PdfGeneratorService } from '@/modules/official-documents/services/pdf-generator.service';
import { DocumentStorageHelper } from '@/modules/official-documents/services/document-storage-helper.service';
import { OfficialDocumentAuditService } from '@/modules/official-documents/services/official-document-audit.service';
import {
  DocumentAuditAction,
  OfficialDocumentType,
} from '@/modules/official-documents/entities/official-document-audit.entity';
import { AuthActor } from '@/modules/official-documents/services/allotment-memo.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';

@Injectable()
export class DefectMemoService {
  private readonly logger = new Logger(DefectMemoService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(DefectMemo)
    private readonly memoRepo: Repository<DefectMemo>,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    @InjectRepository(Allotment)
    private readonly allotmentRepo: Repository<Allotment>,
    @InjectRepository(SectionStaff)
    private readonly staffRepo: Repository<SectionStaff>,
    private readonly filesService: FilesService,
    private readonly sequenceService: DocumentSequenceService,
    private readonly cryptoService: DocumentCryptoService,
    private readonly pdfGenerator: PdfGeneratorService,
    private readonly storageHelper: DocumentStorageHelper,
    private readonly auditService: OfficialDocumentAuditService,
    private readonly claims: ClaimRemovalService,
  ) {}

  async issueRecognitionDefectMemo(
    allotmentId: string,
    dueDate: string,
    actor: AuthActor,
  ) {
    if (actor.role !== UserRole.COLLEGE || !actor.id) {
      throw new ForbiddenException();
    }
    const allotment = await this.allotmentRepo.findOne({
      where: { id: allotmentId },
      relations: { collegeCourse: { college: true } },
    });
    if (!allotment || allotment.collegeCourse.college.userId !== actor.id) {
      throw new ForbiddenException('Allotment does not belong to this college');
    }
    const decision = allotment.recognitionReview?.decision;
    if (decision !== 'MISSING' && decision !== 'INVALID') {
      throw new BadRequestException(
        'No recognition certificate defect recorded',
      );
    }
    return this.createMemo(
      {
        applicationId: allotment.applicationId,
        allotmentId,
        dueDate,
        items: [
          {
            documentType: DocumentType.OTHER,
            defectCategory:
              decision === 'MISSING'
                ? DefectCategory.MISSING
                : DefectCategory.MISMATCH,
            staffNote:
              'Kannur University recognition certificate is ' +
              decision.toLowerCase() +
              '. Please provide a valid certificate.',
          },
        ],
      },
      actor,
    );
  }

  async issueDefectMemo(
    dto: CreateDefectMemoDto,
    actor: AuthActor,
  ): Promise<DefectMemo> {
    if (actor.role === UserRole.COLLEGE) throw new ForbiddenException();
    return this.createMemo(dto, actor);
  }

  async issueCollegeMemo(
    allotmentId: string,
    dto: { documentCode: string; defectCategory: DefectCategory; reason: string; dueDate: string },
    actor: AuthActor,
  ) {
    if (actor.role !== UserRole.COLLEGE || !actor.id) throw new ForbiddenException();
    const seat = await this.allotmentRepo.findOneBy({
      id: allotmentId, isTrial: false, collegeCourse: { college: { userId: actor.id } },
    });
    if (!seat) throw new NotFoundException('Allotment unavailable');
    const documents = await loadApplicationDocuments(this.dataSource.manager, seat.applicationId);
    const item = documents.checklist.find(entry => entry.code === dto.documentCode);
    if (!item || item.code === 'RECOGNITION') throw new BadRequestException('Use a current checklist item or the recognition review');
    const claims = new Map<string, AdmissionClaim>([
      ['COMMUNITY', AdmissionClaim.CATEGORY], ['NON_CREAMY', AdmissionClaim.CATEGORY],
      ['EWS', AdmissionClaim.EWS], ['PWBD', AdmissionClaim.PWBD], ['NCC', AdmissionClaim.NCC],
      ['NSS', AdmissionClaim.NSS], ['SPC', AdmissionClaim.SPC], ['SCOUTS', AdmissionClaim.SCOUTS],
      ['SERVICE', AdmissionClaim.EX_SERVICE],
    ]);
    const types = new Map<string, DocumentType>([
      ['MARK_LIST', DocumentType.PLUS_TWO], ['TRANSFER', DocumentType.TRANSFER_CERTIFICATE],
      ['CONDUCT', DocumentType.CONDUCT_CERTIFICATE], ['NATIVITY', DocumentType.NATIVITY_CERTIFICATE],
      ['COMMUNITY', DocumentType.CASTE_CERTIFICATE], ['IDENTITY', DocumentType.PHOTO],
    ]);
    return this.createMemo({
      applicationId: seat.applicationId, allotmentId, dueDate: dto.dueDate, claim: claims.get(item.code),
      items: [{
        documentType: types.get(item.code) ?? DocumentType.OTHER,
        defectCategory: dto.defectCategory,
        staffNote: item.label.slice(0, 240) + ' - ' + dto.reason.trim(),
      }],
    }, actor, item.code);
  }

  private async createMemo(
    dto: CreateDefectMemoDto,
    actor: AuthActor,
    documentCode?: string,
  ): Promise<DefectMemo> {
    const dueDate = new Date(dto.dueDate);
    if (Number.isNaN(dueDate.getTime()) || dueDate <= new Date()) {
      throw new BadRequestException('dueDate must be a valid future date');
    }

    const application = await this.applicationRepo.findOne({
      where: { id: dto.applicationId },
      relations: ['applicantProfile'],
    });
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    let allotment: Allotment | null = null;
    if (dto.allotmentId) {
      allotment = await this.allotmentRepo.findOne({
        where: { id: dto.allotmentId, applicationId: dto.applicationId },
        relations: [
          'collegeCourse',
          'collegeCourse.college',
          'collegeCourse.course',
        ],
      });
      if (!allotment) {
        throw new NotFoundException('Allotment not found for this application');
      }
    }

    const staff = await this.staffRepo.findOne({
      where: { user: { id: actor.id } },
    });
    const issuedByStaffName = staff?.staffName ?? 'Verification Officer';

    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      if (dto.claim && (!allotment || dto.items.length !== 1)) {
        throw new BadRequestException(
          'Use a separate allotment memo for each disputed claim',
        );
      }
      if (allotment) {
        const round = await lockReportingRound(manager, allotment.roundId);
        if (actor.role !== UserRole.COLLEGE) requireReportingWindow(round);
        const current = await manager.findOne(Allotment, {
          where: {
            id: allotment.id,
            roundId: round.id,
            applicationId: application.id,
            isTrial: false,
          },
          relations: { collegeCourse: { college: true } },
          lock: { mode: 'pessimistic_write' },
        });
        if (!current || current.status !== AllotmentStatus.ALLOTTED)
          throw new BadRequestException('Allotment is not awaiting reporting');
        if (actor.role === UserRole.COLLEGE) {
          if (current.collegeCourse.college.userId !== actor.id)
            throw new ForbiddenException();
          await requireSeatReportingWindow(manager, round, current.allottedQuota);
          const code = documentCode ?? 'RECOGNITION';
          const existing = await manager.find(DefectMemo, {
            where: { allotmentId: current.id },
            select: { status: true, snapshotData: true },
          });
          if (existing.some(memo => memo.status !== DefectMemoStatus.VERIFIED_CLEARED &&
            memo.snapshotData?.documentCode === code))
            throw new BadRequestException('This document already has an unresolved memo');
          if (
            !documentCode &&
            (!current.recognitionReview ||
              !['MISSING', 'INVALID'].includes(
                current.recognitionReview.decision,
              ) ||
              current.recognitionReview.decision !==
                allotment.recognitionReview?.decision)
          ) {
            throw new BadRequestException(
              'Check the current recognition decision',
            );
          }
        }
        await manager.update(Allotment, current.id, {
          collegeVerifiedAt: null,
          collegeVerifiedBy: null,
        });
      } else if (actor.role === UserRole.COLLEGE)
        throw new ForbiddenException();
      const now = new Date();
      const year = now.getFullYear();
      const seq = await this.sequenceService.nextValue(`DM:${year}`, manager);
      const memoNumber = this.sequenceService.formatSerial('DM', year, seq);

      const snapshot: Record<string, unknown> = {
        ...(actor.role === UserRole.COLLEGE && { documentCode: documentCode ?? 'RECOGNITION' }),
        claim: dto.claim ?? null,
        memoNumber,
        applicationId: application.id,
        applicationNumber: application.applicationNumber,
        applicantName: application.applicantProfile?.fullName ?? 'Candidate',
        allotmentId: allotment?.id ?? null,
        collegeName: allotment?.collegeCourse?.college?.collegeName ?? null,
        courseName: allotment?.collegeCourse?.course?.courseName ?? null,
        issuedByStaffName,
        dueDate: dueDate.toISOString().slice(0, 10),
        overallRemarks: dto.overallRemarks ?? null,
        items: dto.items.map((i) => ({
          documentType: i.documentType,
          defectCategory: i.defectCategory,
          staffNote: i.staffNote,
        })),
      };

      const documentHash = this.cryptoService.computeSnapshotHash(snapshot);
      const pdfBuffer = await this.pdfGenerator.renderDefectMemo({
        memoNumber,
        issuedAt: now.toISOString().slice(0, 10),
        dueDate: dueDate.toISOString().slice(0, 10),
        applicationNumber: application.applicationNumber,
        applicantName: application.applicantProfile?.fullName ?? 'Candidate',
        collegeName: allotment?.collegeCourse?.college?.collegeName ?? null,
        courseName: allotment?.collegeCourse?.course?.courseName ?? null,
        issuedByStaffName,
        overallRemarks: dto.overallRemarks ?? null,
        items: dto.items,
        documentHash,
      });

      const mediaFile = await this.storageHelper.savePdfBuffer(
        pdfBuffer,
        `${memoNumber.replace(/\//g, '_')}.pdf`,
        DocumentType.OTHER,
        manager,
      );

      const memoRepo = manager.getRepository(DefectMemo);
      const memo = memoRepo.create({
        memoNumber,
        applicationId: application.id,
        allotmentId: allotment?.id ?? null,
        issuedByUserId: actor.id,
        status: DefectMemoStatus.OPEN,
        dueDate,
        overallRemarks: dto.overallRemarks ?? null,
        snapshotData: snapshot,
        documentHash,
        fileId: mediaFile.id,
        issuedAt: now,
        items: dto.items.map((item) =>
          manager.getRepository(DefectMemoItem).create({
            documentType: item.documentType,
            defectCategory: item.defectCategory,
            staffNote: item.staffNote,
            itemStatus: DefectItemStatus.PENDING,
          }),
        ),
      });

      const saved = await memoRepo.save(memo);

      await this.auditService.log(
        {
          documentType: OfficialDocumentType.DEFECT_MEMO,
          documentId: saved.id,
          serialNumber: saved.memoNumber,
          action: DocumentAuditAction.ISSUED,
          actorId: actor.id,
          metadata: { itemCount: dto.items.length, dueDate: dto.dueDate },
        },
        manager,
      );

      return saved;
    });
  }

  async rectifyDefectItem(
    memoId: string,
    itemId: string,
    file: Express.Multer.File,
    applicantNote: string | undefined,
    actor: AuthActor,
  ): Promise<DefectMemo> {
    if (!file) {
      throw new BadRequestException('Replacement document file is required');
    }

    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const memoRepo = manager.getRepository(DefectMemo);
      const memo = await memoRepo.findOne({
        where: { id: memoId },
        relations: ['application', 'items'],
        lock: { mode: 'pessimistic_write' },
      });

      if (!memo) {
        throw new NotFoundException('Defect memo not found');
      }
      if (memo.application.userId !== actor.id) {
        throw new ForbiddenException(
          'You can only rectify your own defect memo',
        );
      }
      if (
        memo.status !== DefectMemoStatus.OPEN &&
        memo.status !== DefectMemoStatus.RECTIFIED_SUBMITTED
      ) {
        throw new BadRequestException(
          `Cannot rectify defect memo in status ${memo.status}`,
        );
      }
      if (new Date() > memo.dueDate) {
        memo.status = DefectMemoStatus.EXPIRED;
        await memoRepo.save(memo);
        throw new BadRequestException(
          'Defect memo rectification deadline has passed',
        );
      }

      const item = memo.items.find((i) => i.id === itemId);
      if (!item) {
        throw new NotFoundException('Defect memo item not found');
      }
      if (item.itemStatus === DefectItemStatus.APPROVED) {
        throw new BadRequestException('This item is already approved');
      }

      const uploaded = await this.filesService.uploadFile(
        file,
        FileCategory.CORRECTION,
        item.documentType,
        manager,
      );

      item.resolutionFileId = uploaded.id;
      item.applicantNote = applicantNote ?? null;
      item.itemStatus = DefectItemStatus.RESUBMITTED;
      await manager.getRepository(DefectMemoItem).save(item);

      const allAddressed = memo.items.every(
        (i) =>
          i.itemStatus === DefectItemStatus.RESUBMITTED ||
          i.itemStatus === DefectItemStatus.APPROVED,
      );
      if (allAddressed) {
        memo.status = DefectMemoStatus.RECTIFIED_SUBMITTED;
        await memoRepo.save(memo);
      }

      await this.auditService.log(
        {
          documentType: OfficialDocumentType.DEFECT_MEMO,
          documentId: memo.id,
          serialNumber: memo.memoNumber,
          action: DocumentAuditAction.RECTIFIED,
          actorId: actor.id,
          metadata: { itemId, fileId: uploaded.id },
        },
        manager,
      );

      return memoRepo.findOneOrFail({
        where: { id: memo.id },
        relations: ['items'],
      });
    });
  }

  async reopenForReconsideration(
    memoId: string,
    deadline: string,
    actor: AuthActor,
  ) {
    const dueDate = new Date(deadline);
    if (!Number.isFinite(dueDate.getTime()) || dueDate <= new Date())
      throw new BadRequestException('Set a future deadline');
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const memo = await manager.findOneOrFail(DefectMemo, {
        where: { id: memoId },
        relations: { items: true },
        lock: { mode: 'pessimistic_write' },
      });
      await this.checkCollegeOwner(memo, actor, manager);
      const removedCategoryClaim =
        memo.status === DefectMemoStatus.VERIFIED_CLEARED &&
        memo.snapshotData?.claim === AdmissionClaim.CATEGORY &&
        memo.items?.length === 1 &&
        memo.items[0].itemStatus === DefectItemStatus.REJECTED;
      if (
        !memo.allotmentId ||
        (!removedCategoryClaim &&
          ![
            DefectMemoStatus.EXPIRED,
            DefectMemoStatus.ESCALATED_REJECTED,
          ].includes(memo.status))
      ) {
        throw new BadRequestException(
          'Only an expired or rejected memo can be reopened',
        );
      }
      const allotment = await manager.findOneOrFail(Allotment, {
        where: {
          id: memo.allotmentId,
          applicationId: memo.applicationId,
          isTrial: false,
        },
      });
      if (
        allotment.status !== AllotmentStatus.REJECTED_VERIFICATION ||
        !allotment.reconsiderationRequestedAt
      )
        throw new BadRequestException(
          'Student reconsideration request required',
        );
      await manager.update(DefectMemo, memo.id, {
        status: DefectMemoStatus.OPEN,
        dueDate,
      });
      await this.auditService.log(
        {
          documentType: OfficialDocumentType.DEFECT_MEMO,
          documentId: memo.id,
          serialNumber: memo.memoNumber,
          action: DocumentAuditAction.RECTIFIED,
          actorId: actor.id,
          metadata: {
            reason: 'REOPEN_FOR_RECONSIDERATION',
            dueDate: dueDate.toISOString(),
          },
        },
        manager,
      );
      return { status: DefectMemoStatus.OPEN, dueDate };
    });
  }

  async reviewDefectMemo(
    memoId: string,
    dto: ReviewDefectMemoDto,
    actor: AuthActor,
  ): Promise<DefectMemo> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const memoRepo = manager.getRepository(DefectMemo);
      const memo = await memoRepo.findOne({
        where: { id: memoId },
        relations: ['items'],
        lock: { mode: 'pessimistic_write' },
      });

      if (!memo) {
        throw new NotFoundException('Defect memo not found');
      }
      if (
        memo.status === DefectMemoStatus.VERIFIED_CLEARED ||
        memo.status === DefectMemoStatus.ESCALATED_REJECTED
      ) {
        throw new BadRequestException(
          `Defect memo is already finalized (${memo.status})`,
        );
      }

      const itemRepo = manager.getRepository(DefectMemoItem);
      for (const review of dto.items) {
        const item = memo.items.find((i) => i.id === review.itemId);
        if (!item) {
          throw new NotFoundException(`Defect item ${review.itemId} not found`);
        }
        if (
          review.decision === DefectItemStatus.APPROVED &&
          (!item.resolutionFileId ||
            item.itemStatus !== DefectItemStatus.RESUBMITTED)
        ) {
          throw new BadRequestException(
            'Review the replacement certificate before clearing a defect',
          );
        }
        item.itemStatus = review.decision;
        item.reviewNote = review.reviewNote ?? null;
        await itemRepo.save(item);
      }

      const allApproved = memo.items.every(
        (i) => i.itemStatus === DefectItemStatus.APPROVED,
      );

      const categoryRestored =
        allApproved &&
        memo.snapshotData?.claim === AdmissionClaim.CATEGORY &&
        (await this.claims.restoreCategoryClaim(manager, memo.applicationId));
      if (allApproved) {
        memo.status = DefectMemoStatus.VERIFIED_CLEARED;
        memo.clearedAt = new Date();
      } else if (dto.escalateToRejected) {
        memo.status = DefectMemoStatus.ESCALATED_REJECTED;
        if (memo.allotmentId) {
          await manager.update(
            Allotment,
            {
              id: memo.allotmentId,
              isTrial: false,
              status: AllotmentStatus.ALLOTTED,
            },
            { status: AllotmentStatus.REJECTED_VERIFICATION },
          );
        }
      } else {
        memo.status = DefectMemoStatus.OPEN;
      }

      const saved = await memoRepo.save(memo);

      await this.auditService.log(
        {
          documentType: OfficialDocumentType.DEFECT_MEMO,
          documentId: saved.id,
          serialNumber: saved.memoNumber,
          action: allApproved
            ? DocumentAuditAction.CLEARED
            : dto.escalateToRejected
              ? DocumentAuditAction.ESCALATED
              : DocumentAuditAction.RECTIFIED,
          actorId: actor.id,
          metadata: { status: saved.status, categoryRestored },
        },
        manager,
      );

      return saved;
    });
  }

  private async checkCollegeOwner(memo: DefectMemo, actor: AuthActor, manager = this.dataSource.manager) {
    if (actor.role !== UserRole.COLLEGE) return;
    if (!actor.id || !memo.allotmentId || !await manager.existsBy(Allotment, {
      id: memo.allotmentId, applicationId: memo.applicationId, isTrial: false,
      collegeCourse: { college: { userId: actor.id, isActive: true } },
    })) throw new ForbiddenException('Memo unavailable for this college');
  }

  async getMemoPdf(
    memoId: string,
    actor: AuthActor,
  ): Promise<{ buffer: Buffer; fileName: string; memo: DefectMemo }> {
    const memo = await this.memoRepo.findOne({
      where: { id: memoId },
      relations: ['application', 'file'],
    });
    if (!memo) {
      throw new NotFoundException('Defect memo not found');
    }

    if (
      actor.role === UserRole.APPLICANT &&
      memo.application.userId !== actor.id
    ) {
      throw new ForbiddenException('You can only access your own defect memo');
    }

    await this.checkCollegeOwner(memo, actor);
    const buffer = await this.storageHelper.readStoredPdf(memo.file);
    await this.auditService.log({
      documentType: OfficialDocumentType.DEFECT_MEMO,
      documentId: memo.id,
      serialNumber: memo.memoNumber,
      action: DocumentAuditAction.DOWNLOADED,
      actorId: actor.id,
    });

    return {
      buffer,
      fileName: `${memo.memoNumber.replace(/\//g, '_')}.pdf`,
      memo,
    };
  }

  async listForApplication(
    applicationId: string,
    actor: AuthActor,
  ): Promise<DefectMemo[]> {
    const application = await this.applicationRepo.findOne({
      where: { id: applicationId },
    });
    if (!application) {
      throw new NotFoundException('Application not found');
    }
    if (actor.role === UserRole.APPLICANT && application.userId !== actor.id) {
      throw new ForbiddenException('Forbidden');
    }

    if (actor.role === UserRole.COLLEGE && !actor.id) throw new ForbiddenException();
    return this.memoRepo.find({
      where: actor.role === UserRole.COLLEGE
        ? { applicationId, allotment: { applicationId, isTrial: false, collegeCourse: { college: { userId: actor.id, isActive: true } } } }
        : { applicationId },
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });
  }

  @Cron(CronExpression.EVERY_HOUR)
  async expireOverdueMemos(): Promise<void> {
    const overdue = await this.memoRepo.find({
      where: {
        status: DefectMemoStatus.OPEN,
        dueDate: LessThan(new Date()),
      },
    });
    if (overdue.length === 0) return;

    for (const memo of overdue) {
      const expired = await this.dataSource.transaction(async (manager) => {
        if (await admissionsAreClosed(manager)) return null;
        return manager.update(
          DefectMemo,
          {
            id: memo.id,
            status: DefectMemoStatus.OPEN,
            dueDate: LessThan(new Date()),
          },
          { status: DefectMemoStatus.EXPIRED },
        );
      });
      if (!expired) return;
      if (!expired.affected) continue;
      await this.auditService.log({
        documentType: OfficialDocumentType.DEFECT_MEMO,
        documentId: memo.id,
        serialNumber: memo.memoNumber,
        action: DocumentAuditAction.ESCALATED,
        actorId: null,
        metadata: { reason: 'DUE_DATE_EXPIRED' },
      });
    }
    this.logger.log(`Expired ${overdue.length} overdue defect memo(s)`);
  }
}
