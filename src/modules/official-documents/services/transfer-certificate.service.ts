import { certificateAdmissionDate, certificateDate } from './certificate-date';
import { pendingWithdrawal } from '@/modules/admission/entities/withdrawal-request.entity';
import {
  BadRequestException,
  ConflictException,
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
import {
  TcReason,
  TcStatus,
  TransferCertificate,
} from '@/modules/official-documents/entities/transfer-certificate.entity';
import {
  IssueTcDto,
  RequestTcDto,
  RevokeTcDto,
} from '@/modules/official-documents/dto/transfer-certificate.dto';
import { DocumentSequenceService } from '@/modules/official-documents/services/document-sequence.service';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';
import { PdfGeneratorService } from '@/modules/official-documents/services/pdf-generator.service';
import { DocumentStorageHelper } from '@/modules/official-documents/services/document-storage-helper.service';
import { OfficialDocumentAuditService } from '@/modules/official-documents/services/official-document-audit.service';
import {
  DocumentAuditAction,
  OfficialDocumentType,
} from '@/modules/official-documents/entities/official-document-audit.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { AuthActor } from '@/modules/official-documents/services/allotment-memo.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { ensureTransferCertificate } from './ensure-transfer-certificate';

const ADMITTED_STATUSES = new Set<AllotmentStatus>([
  AllotmentStatus.PERMANENT_ADMITTED,
  AllotmentStatus.TEMPORARY_ADMITTED,
]);

@Injectable()
export class TransferCertificateService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(TransferCertificate)
    private readonly tcRepo: Repository<TransferCertificate>,

    private readonly sequenceService: DocumentSequenceService,
    private readonly cryptoService: DocumentCryptoService,
    private readonly pdfGenerator: PdfGeneratorService,
    private readonly storageHelper: DocumentStorageHelper,
    private readonly auditService: OfficialDocumentAuditService,
  ) {}

  async requestTc(
    dto: RequestTcDto,
    actor: AuthActor,
  ): Promise<TransferCertificate> {
    return this.dataSource.transaction(async (manager) => {
      const allotment = await manager.findOne(Allotment, {
        lock: { mode: 'pessimistic_write' },
        where: { id: dto.allotmentId, isTrial: false },
        relations: ['application', 'collegeCourse', 'collegeCourse.college'],
      });

      if (!allotment) {
        throw new NotFoundException('Allotment not found');
      }

      if (
        actor.role === UserRole.APPLICANT &&
        allotment.application.userId !== actor.id
      ) {
        throw new ForbiddenException(
          'You can only request TC for your own admission',
        );
      }
      if (
        actor.role === UserRole.COLLEGE &&
        allotment.collegeCourse.college.userId !== actor.id
      ) {
        throw new ForbiddenException('Allotment belongs to another college');
      }

      const ended = [
        AllotmentStatus.WITHDRAWN,
        AllotmentStatus.ADMISSION_CANCELLED,
        AllotmentStatus.UPGRADED_RELIEVED,
      ].includes(allotment.status);
      if (!ended && !ADMITTED_STATUSES.has(allotment.status))
        throw new BadRequestException('An admission is required for a TC');
      if (!ended && dto.reason === TcReason.WITHDRAWAL)
        throw new BadRequestException(
          'Request withdrawal and obtain college approval first',
        );
      if (!ended) {
        const latest = await manager
          .createQueryBuilder(Allotment, 'seat')
          .innerJoin('seat.round', 'admissionRound')
          .where(
            'seat.applicationId = :applicationId AND seat.isTrial = false',
            { applicationId: allotment.applicationId },
          )
          .orderBy('admissionRound.roundNumber', 'DESC')
          .getOne();
        if (latest?.id !== allotment.id)
          throw new ConflictException(
            'Use the current admission for a TC request',
          );
      }
      const reason = ended
        ? allotment.status === AllotmentStatus.UPGRADED_RELIEVED
          ? TcReason.TRANSFER
          : TcReason.WITHDRAWAL
        : dto.reason;
      const certificate = await ensureTransferCertificate(
        manager,
        allotment,
        reason,
        dto.reasonDetails,
      );
      return certificate;
    });
  }

  async issueTc(
    tcId: string,
    dto: IssueTcDto,
    actor: AuthActor,
  ): Promise<TransferCertificate> {
    if (dto.duesCleared !== true) {
      throw new BadRequestException(
        'Cannot issue Transfer Certificate until all fee and library dues are cleared',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const txTcRepo = manager.getRepository(TransferCertificate);
      const tc = await txTcRepo.findOne({
        where: { id: tcId },
        relations: [
          'application',
          'application.applicantProfile',
          'allotment',
          'college',
          'course',
        ],
        lock: { mode: 'pessimistic_write' },
      });

      if (!tc) {
        throw new NotFoundException('Transfer Certificate request not found');
      }
      if (actor.role === UserRole.COLLEGE && tc.college.userId !== actor.id) {
        throw new ForbiddenException(
          'You can only issue TCs for your own college',
        );
      }
      if (tc.status === TcStatus.ISSUED) {
        throw new ConflictException('Transfer Certificate is already issued');
      }
      if (tc.status === TcStatus.REVOKED) {
        throw new BadRequestException('Cannot issue a revoked TC request');
      }

      const ended = [
        AllotmentStatus.WITHDRAWN,
        AllotmentStatus.ADMISSION_CANCELLED,
        AllotmentStatus.UPGRADED_RELIEVED,
      ].includes(tc.allotment.status);
      if (!ended && !ADMITTED_STATUSES.has(tc.allotment.status))
        throw new ConflictException("An admission is required for a TC");
      if (
        !ended &&
        (dto.releaseSeat ||
          tc.reason === TcReason.TRANSFER ||
          tc.reason === TcReason.WITHDRAWAL ||
          await pendingWithdrawal(manager, tc.allotment.id))
      )
        throw new ConflictException(
          'Complete the withdrawal review before issuing a leaving certificate',
        );
      const now = new Date();
      const issuedAt = certificateDate(now);
      const year = Number(issuedAt.slice(0, 4));
      const seq = await this.sequenceService.nextValue(
        `TC:${year}:${tc.collegeId}`,
        manager,
      );
      const tcNumber = this.sequenceService.formatSerial(
        'TC',
        year,
        seq,
        tc.college.collegeCode,
      );

      const dateOfAdmission = await certificateAdmissionDate(manager, tc.allotment);
      const dateOfLeaving = dto.dateOfLeaving ?? issuedAt;
      if (dateOfLeaving < dateOfAdmission || dateOfLeaving > issuedAt) {
        throw new BadRequestException('Leaving date must be between admission and today');
      }

      const snapshot: Record<string, unknown> = {
        tcNumber,
        applicationNumber: tc.application.applicationNumber,
        studentName: tc.application.applicantProfile?.fullName ?? 'Student',
        dateOfBirth: tc.application.applicantProfile?.dateOfBirth
          ? new Date(tc.application.applicantProfile.dateOfBirth)
              .toISOString()
              .slice(0, 10)
          : '-',
        collegeCode: tc.college.collegeCode,
        collegeName: tc.college.collegeName,
        courseCode: tc.course.courseCode,
        courseName: tc.course.courseName,
        dateOfAdmission,
        dateOfLeaving,
        reason: tc.reason,
        duesCleared: true,
        issuedByStaffName: 'Principal / Authorized Signatory',
      };

      const documentHash = this.cryptoService.computeSnapshotHash(snapshot);
      const pdfBuffer = await this.pdfGenerator.renderTransferCertificate({
        ...(snapshot as Omit<
          Parameters<PdfGeneratorService['renderTransferCertificate']>[0],
          'issuedAt' | 'isDuplicate' | 'documentHash'
        >),
        issuedAt,
        isDuplicate: false,
        documentHash,
      });

      const mediaFile = await this.storageHelper.savePdfBuffer(
        pdfBuffer,
        `${tcNumber.replace(/\//g, '_')}.pdf`,
        DocumentType.TRANSFER_CERTIFICATE,
        manager,
      );

      tc.tcNumber = tcNumber;
      tc.status = TcStatus.ISSUED;
      tc.duesCleared = true;
      tc.dateOfAdmission = dateOfAdmission;
      tc.dateOfLeaving = dateOfLeaving;
      tc.issuedByUserId = actor.id;
      tc.issuedAt = now;
      tc.snapshotData = snapshot;
      tc.documentHash = documentHash;
      tc.fileId = mediaFile.id;

      const saved = await txTcRepo.save(tc);

      await this.auditService.log(
        {
          documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
          documentId: saved.id,
          serialNumber: tcNumber,
          action: DocumentAuditAction.ISSUED,
          actorId: actor.id,
          metadata: { reason: tc.reason, releaseSeat: false },
        },
        manager,
      );

      return saved;
    });
  }

  async issueDuplicateTc(
    originalTcId: string,
    actor: AuthActor,
    expectedDuplicateCount = 0,
  ): Promise<TransferCertificate> {
    return this.dataSource.transaction(async (manager) => {
      const txTcRepo = manager.getRepository(TransferCertificate);
      const original = await txTcRepo.findOne({
        where: { id: originalTcId },
        lock: { mode: 'pessimistic_write' },
        relations: ['college'],
      });
      if (
        !original ||
        original.isDuplicate ||
        original.status !== TcStatus.ISSUED ||
        !original.snapshotData
      ) {
        throw new BadRequestException(
          'Duplicate can only be issued for an already ISSUED Transfer Certificate',
        );
      }
      if (
        actor.role === UserRole.COLLEGE &&
        original.college.userId !== actor.id
      ) {
        throw new ForbiddenException(
          'You can only issue duplicate TCs for your college',
        );
      }

      // The original is locked so two submissions from the same history cannot both issue a copy.
      const duplicateCount = await txTcRepo.countBy({ parentTcId: original.id });
      if (duplicateCount !== expectedDuplicateCount)
        throw new ConflictException('Duplicate history changed. Refresh and check the existing PDFs first.');

      const duplicateNumber = await this.sequenceService.nextValue(
        'TC-DUP:' + original.id,
        manager,
      );
      const duplicateSerial = original.tcNumber + '-DUP-' + duplicateNumber;
      const now = new Date();
      const snapshot = {
        ...original.snapshotData,
        tcNumber: duplicateSerial,
        originalTcNumber: original.tcNumber,
        duplicateIssuedAt: certificateDate(now),
      };
      const documentHash = this.cryptoService.computeSnapshotHash(snapshot);

      const pdfBuffer = await this.pdfGenerator.renderTransferCertificate({
        ...(original.snapshotData as Omit<
          Parameters<PdfGeneratorService['renderTransferCertificate']>[0],
          'issuedAt' | 'isDuplicate' | 'documentHash'
        >),
        tcNumber: duplicateSerial,
        issuedAt: certificateDate(now),
        isDuplicate: true,
        documentHash,
      });

      const mediaFile = await this.storageHelper.savePdfBuffer(
        pdfBuffer,
        `${duplicateSerial.replace(/\//g, '_')}.pdf`,
        DocumentType.TRANSFER_CERTIFICATE,
        manager,
      );

      const dup = txTcRepo.create({
        tcNumber: duplicateSerial,
        applicationId: original.applicationId,
        allotmentId: original.allotmentId,
        collegeId: original.collegeId,
        courseId: original.courseId,
        status: TcStatus.ISSUED,
        reason: original.reason,
        dateOfAdmission: original.dateOfAdmission,
        dateOfLeaving: original.dateOfLeaving,
        duesCleared: original.duesCleared,
        isDuplicate: true,
        parentTcId: original.id,
        issuedByUserId: actor.id,
        issuedAt: now,
        snapshotData: snapshot,
        documentHash,
        fileId: mediaFile.id,
      });

      const saved = await txTcRepo.save(dup);
      await this.auditService.log(
        {
          documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
          documentId: saved.id,
          serialNumber: duplicateSerial,
          action: DocumentAuditAction.DUPLICATE_ISSUED,
          actorId: actor.id,
          metadata: {
            parentTcId: original.id,
            originalTcNumber: original.tcNumber,
          },
        },
        manager,
      );

      return saved;
    });
  }

  async revokeTc(
    tcId: string,
    dto: RevokeTcDto,
    actor: AuthActor,
  ): Promise<TransferCertificate> {
    const tc = await this.tcRepo.findOne({ where: { id: tcId } });
    if (!tc) {
      throw new NotFoundException('Transfer Certificate not found');
    }
    if (tc.status === TcStatus.REVOKED) {
      throw new BadRequestException('Transfer Certificate is already revoked');
    }

    tc.status = TcStatus.REVOKED;
    tc.revokedReason = dto.revokedReason;
    const saved = await this.tcRepo.save(tc);

    await this.auditService.log({
      documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
      documentId: saved.id,
      serialNumber: saved.tcNumber ?? saved.id,
      action: DocumentAuditAction.REVOKED,
      actorId: actor.id,
      metadata: { revokedReason: dto.revokedReason },
    });

    return saved;
  }

  async getTcPdf(
    tcId: string,
    actor: AuthActor,
  ): Promise<{ buffer: Buffer; fileName: string; tc: TransferCertificate }> {
    const tc = await this.tcRepo.findOne({
      where: { id: tcId },
      relations: ['application', 'college', 'file'],
    });
    if (!tc) {
      throw new NotFoundException('Transfer Certificate not found');
    }
    if (
      actor.role === UserRole.APPLICANT &&
      tc.application.userId !== actor.id
    ) {
      throw new ForbiddenException('You can only download your own TC');
    }
    if (actor.role === UserRole.COLLEGE && tc.college.userId !== actor.id) {
      throw new ForbiddenException('TC belongs to another college');
    }
    if (tc.status !== TcStatus.ISSUED) {
      throw new BadRequestException(
        `TC PDF is only available when ISSUED (current status: ${tc.status})`,
      );
    }

    const buffer = await this.storageHelper.readStoredPdf(tc.file);
    await this.auditService.log({
      documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
      documentId: tc.id,
      serialNumber: tc.tcNumber ?? tc.id,
      action: DocumentAuditAction.DOWNLOADED,
      actorId: actor.id,
    });

    return {
      buffer,
      fileName: `${(tc.tcNumber ?? tc.id).replace(/\//g, '_')}.pdf`,
      tc,
    };
  }
}
