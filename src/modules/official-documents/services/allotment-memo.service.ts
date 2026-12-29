import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { RoundStatus } from '@/modules/allotment/entities/allotment-round.entity';
import {
  AllotmentMemo,
  AllotmentMemoStatus,
} from '@/modules/official-documents/entities/allotment-memo.entity';
import { DocumentSequenceService } from '@/modules/official-documents/services/document-sequence.service';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';
import {
  AllotmentMemoPdfPayload,
  PdfGeneratorService,
} from '@/modules/official-documents/services/pdf-generator.service';
import { DocumentStorageHelper } from '@/modules/official-documents/services/document-storage-helper.service';
import { OfficialDocumentAuditService } from '@/modules/official-documents/services/official-document-audit.service';
import {
  DocumentAuditAction,
  OfficialDocumentType,
} from '@/modules/official-documents/entities/official-document-audit.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';

export interface AuthActor {
  id: string;
  role: UserRole;
}

const PUBLISHED_ROUND_STATUSES = new Set<RoundStatus>([
  RoundStatus.ALLOTMENT_PUBLISHED,
  RoundStatus.REPORTING_OPEN,
  RoundStatus.REPORTING_CLOSED,
  RoundStatus.COMPLETED,
]);

@Injectable()
export class AllotmentMemoService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AllotmentMemo)
    private readonly memoRepo: Repository<AllotmentMemo>,
    @InjectRepository(Allotment)
    private readonly allotmentRepo: Repository<Allotment>,
    private readonly sequenceService: DocumentSequenceService,
    private readonly cryptoService: DocumentCryptoService,
    private readonly pdfGenerator: PdfGeneratorService,
    private readonly storageHelper: DocumentStorageHelper,
    private readonly auditService: OfficialDocumentAuditService,
  ) {}

  private mapAllotmentToMemoStatus(
    status: AllotmentStatus,
  ): AllotmentMemoStatus {
    if (status === AllotmentStatus.UPGRADED_RELIEVED) {
      return AllotmentMemoStatus.SUPERSEDED;
    }
    if (
      status === AllotmentStatus.CANCELLED_NON_REPORTING ||
      status === AllotmentStatus.REJECTED_VERIFICATION
    ) {
      return AllotmentMemoStatus.VOID;
    }
    return AllotmentMemoStatus.ACTIVE;
  }

  async getOrIssueMemoPdf(
    allotmentId: string,
    actor: AuthActor,
  ): Promise<{ buffer: Buffer; fileName: string; memo: AllotmentMemo }> {
    const allotment = await this.allotmentRepo.findOne({
      where: { id: allotmentId },
      relations: [
        'round',
        'application',
        'application.applicantProfile',
        'collegeCourse',
        'collegeCourse.college',
        'collegeCourse.course',
      ],
    });

    if (!allotment) {
      throw new NotFoundException('Allotment record not found');
    }

    this.assertAccess(allotment, actor);

    if (!PUBLISHED_ROUND_STATUSES.has(allotment.round.status)) {
      throw new BadRequestException(
        'Allotment memo is only available after the allotment round is published',
      );
    }

    const expectedStatus = this.mapAllotmentToMemoStatus(allotment.status);
    let memo = await this.memoRepo.findOne({
      where: { allotmentId },
      relations: ['file'],
    });

    if (memo && memo.status === expectedStatus && memo.file) {
      const buffer = await this.storageHelper.readStoredPdf(memo.file);
      await this.auditService.log({
        documentType: OfficialDocumentType.ALLOTMENT_MEMO,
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

    // Issue or re-render (if status transitioned to SUPERSEDED / VOID)
    const result = await this.dataSource.transaction(async (manager) => {
      const txMemoRepo = manager.getRepository(AllotmentMemo);
      let existing = await txMemoRepo.findOne({
        where: { allotmentId },
        lock: { mode: 'pessimistic_write' },
      });

      const now = new Date();
      const year = now.getFullYear();

      const memoNumber = existing
        ? existing.memoNumber
        : this.sequenceService.formatSerial(
            'AM',
            year,
            await this.sequenceService.nextValue(`AM:${year}`, manager),
          );

      const snapshot: Record<string, unknown> = {
        memoNumber,
        allotmentId: allotment.id,
        roundId: allotment.roundId,
        roundNumber: allotment.round.roundNumber,
        roundType: allotment.round.roundType,
        applicationId: allotment.applicationId,
        applicationNumber: allotment.application.applicationNumber,
        applicantName:
          allotment.application.applicantProfile?.fullName ?? 'Candidate',
        dateOfBirth: allotment.application.applicantProfile?.dateOfBirth
          ? new Date(allotment.application.applicantProfile.dateOfBirth)
              .toISOString()
              .slice(0, 10)
          : '-',
        collegeId: allotment.collegeCourse.collegeId,
        collegeCode: allotment.collegeCourse.college.collegeCode,
        collegeName: allotment.collegeCourse.college.collegeName,
        collegeAddress: allotment.collegeCourse.college.collegeAddress,
        courseCode: allotment.collegeCourse.course.courseCode,
        courseName: allotment.collegeCourse.course.courseName,
        courseCategory: allotment.collegeCourse.category,
        allottedQuota: allotment.allottedQuota,
        preferenceNumber: allotment.allottedPreferenceNumber,
        collegeFee: allotment.collegeCourse.collegeSpecificFee
          ? String(allotment.collegeCourse.collegeSpecificFee)
          : null,
        reportingStartDate: allotment.round.reportingStartDate
          ? allotment.round.reportingStartDate.toISOString().slice(0, 10)
          : null,
        reportingEndDate: allotment.round.reportingEndDate
          ? allotment.round.reportingEndDate.toISOString().slice(0, 10)
          : null,
      };

      const documentHash = this.cryptoService.computeSnapshotHash(snapshot);
      const issuedAt = existing?.issuedAt ?? now;

      const pdfPayload: AllotmentMemoPdfPayload = {
        ...(snapshot as Omit<
          AllotmentMemoPdfPayload,
          'issuedAt' | 'documentHash' | 'statusWatermark'
        >),
        issuedAt: issuedAt.toISOString().slice(0, 10),
        documentHash,
        statusWatermark:
          expectedStatus === AllotmentMemoStatus.ACTIVE
            ? undefined
            : expectedStatus,
      };

      const pdfBuffer =
        await this.pdfGenerator.renderAllotmentMemo(pdfPayload);
      const mediaFile = await this.storageHelper.savePdfBuffer(
        pdfBuffer,
        `${memoNumber.replace(/\//g, '_')}.pdf`,
        DocumentType.OTHER,
        manager,
      );

      if (existing) {
        existing.status = expectedStatus;
        existing.snapshotData = snapshot;
        existing.documentHash = documentHash;
        existing.fileId = mediaFile.id;
        existing = await txMemoRepo.save(existing);
      } else {
        existing = await txMemoRepo.save(
          txMemoRepo.create({
            memoNumber,
            allotmentId: allotment.id,
            roundId: allotment.roundId,
            applicationId: allotment.applicationId,
            collegeId: allotment.collegeCourse.collegeId,
            status: expectedStatus,
            snapshotData: snapshot,
            documentHash,
            fileId: mediaFile.id,
            issuedAt,
          }),
        );
      }

      await this.auditService.log(
        {
          documentType: OfficialDocumentType.ALLOTMENT_MEMO,
          documentId: existing.id,
          serialNumber: existing.memoNumber,
          action: DocumentAuditAction.ISSUED,
          actorId: actor.id,
          metadata: { status: expectedStatus },
        },
        manager,
      );

      return { buffer: pdfBuffer, memo: existing };
    });

    return {
      buffer: result.buffer,
      fileName: `${result.memo.memoNumber.replace(/\//g, '_')}.pdf`,
      memo: result.memo,
    };
  }

  /**
   * Used by College / Section Staff when a student reports at the college with their Allotment Memo.
   */
  async lookupForCollegeAdmission(
    memoNumber: string,
    actor: AuthActor,
  ): Promise<AllotmentMemo & { allotmentStatus: AllotmentStatus }> {
    const memo = await this.memoRepo.findOne({
      where: { memoNumber },
      relations: ['allotment', 'allotment.collegeCourse', 'allotment.collegeCourse.college'],
    });

    if (!memo) {
      throw new NotFoundException(`Allotment memo ${memoNumber} not found`);
    }

    if (
      actor.role === UserRole.COLLEGE &&
      memo.allotment.collegeCourse.college.userId !== actor.id
    ) {
      throw new ForbiddenException(
        'This allotment memo belongs to a different college',
      );
    }

    if (memo.status !== AllotmentMemoStatus.ACTIVE) {
      throw new BadRequestException(
        `Allotment memo is ${memo.status} and cannot be used for admission`,
      );
    }

    return {
      ...memo,
      allotmentStatus: memo.allotment.status,
    };
  }

  private assertAccess(allotment: Allotment, actor: AuthActor): void {
    if (actor.role === UserRole.ADMIN || actor.role === UserRole.SECTION) {
      return;
    }
    if (actor.role === UserRole.APPLICANT) {
      if (allotment.application.userId !== actor.id) {
        throw new ForbiddenException('You can only access your own allotment memo');
      }
      return;
    }
    if (actor.role === UserRole.COLLEGE) {
      if (allotment.collegeCourse.college.userId !== actor.id) {
        throw new ForbiddenException(
          'You can only access allotment memos for your college',
        );
      }
      return;
    }
    throw new ForbiddenException('Unauthorized role');
  }
}
