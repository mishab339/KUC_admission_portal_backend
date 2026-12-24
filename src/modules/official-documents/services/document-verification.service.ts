import {
  CourseConductCertificate,
  ConductCertificateStatus,
} from '../entities/course-conduct-certificate.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AllotmentMemo } from '@/modules/official-documents/entities/allotment-memo.entity';
import { DefectMemo } from '@/modules/official-documents/entities/defect-memo.entity';
import { TransferCertificate } from '@/modules/official-documents/entities/transfer-certificate.entity';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';
import { OfficialDocumentAuditService } from '@/modules/official-documents/services/official-document-audit.service';
import {
  DocumentAuditAction,
  OfficialDocumentType,
} from '@/modules/official-documents/entities/official-document-audit.entity';

export interface VerificationResult {
  valid: boolean;
  documentType: OfficialDocumentType;
  serialNumber: string;
  status: string;
  issuedAt: Date | null;
  summary: Record<string, unknown>;
}

@Injectable()
export class DocumentVerificationService {
  constructor(
    @InjectRepository(AllotmentMemo)
    private readonly allotmentMemoRepo: Repository<AllotmentMemo>,
    @InjectRepository(DefectMemo)
    private readonly defectMemoRepo: Repository<DefectMemo>,
    @InjectRepository(CourseConductCertificate)
    private readonly conductCertificates: Repository<CourseConductCertificate>,
    @InjectRepository(TransferCertificate)
    private readonly tcRepo: Repository<TransferCertificate>,
    private readonly cryptoService: DocumentCryptoService,
    private readonly auditService: OfficialDocumentAuditService,
  ) {}

  async verify(serial: string, sig: string): Promise<VerificationResult> {
    if (!serial || !sig) {
      throw new BadRequestException(
        'serial and sig query parameters are required',
      );
    }

    if (serial.startsWith('AM/')) {
      const memo = await this.allotmentMemoRepo.findOne({
        where: { memoNumber: serial },
      });
      if (!memo) throw new NotFoundException('Allotment memo not found');
      const valid = this.cryptoService.verifySignature(
        serial,
        memo.documentHash,
        sig,
      );
      await this.auditService.log({
        documentType: OfficialDocumentType.ALLOTMENT_MEMO,
        documentId: memo.id,
        serialNumber: serial,
        action: DocumentAuditAction.VERIFIED,
        actorId: null,
        metadata: { valid },
      });
      return {
        valid,
        documentType: OfficialDocumentType.ALLOTMENT_MEMO,
        serialNumber: serial,
        status: memo.status,
        issuedAt: memo.issuedAt,
        summary: valid
          ? {
              applicationNumber: memo.snapshotData.applicationNumber,
              applicantName: memo.snapshotData.applicantName,
              collegeName: memo.snapshotData.collegeName,
              courseName: memo.snapshotData.courseName,
              allottedQuota: memo.snapshotData.allottedQuota,
            }
          : {},
      };
    }

    if (serial.startsWith('DM/')) {
      const memo = await this.defectMemoRepo.findOne({
        where: { memoNumber: serial },
      });
      if (!memo) throw new NotFoundException('Defect memo not found');
      const valid = this.cryptoService.verifySignature(
        serial,
        memo.documentHash,
        sig,
      );
      await this.auditService.log({
        documentType: OfficialDocumentType.DEFECT_MEMO,
        documentId: memo.id,
        serialNumber: serial,
        action: DocumentAuditAction.VERIFIED,
        actorId: null,
        metadata: { valid },
      });
      return {
        valid,
        documentType: OfficialDocumentType.DEFECT_MEMO,
        serialNumber: serial,
        status: memo.status,
        issuedAt: memo.issuedAt,
        summary: valid
          ? {
              applicationNumber: memo.snapshotData.applicationNumber,
              applicantName: memo.snapshotData.applicantName,
              dueDate: memo.dueDate,
            }
          : {},
      };
    }

    if (serial.startsWith('CC/')) {
      const certificate = await this.conductCertificates.findOneBy({
        certificateNumber: serial,
      });
      if (!certificate?.documentHash)
        throw new NotFoundException('Course and Conduct Certificate not found');
      const valid =
        certificate.status === ConductCertificateStatus.ISSUED &&
        this.cryptoService.verifySignature(
          serial,
          certificate.documentHash,
          sig,
        );
      const documentType = OfficialDocumentType.COURSE_CONDUCT_CERTIFICATE;
      await this.auditService.log({
        documentType,
        documentId: certificate.id,
        serialNumber: serial,
        action: DocumentAuditAction.VERIFIED,
        actorId: null,
        metadata: { valid },
      });
      const snapshot = certificate.snapshotData;
      return {
        valid,
        documentType,
        serialNumber: serial,
        status: certificate.status,
        issuedAt: certificate.issuedAt,
        summary: valid
          ? {
              studentName: snapshot?.studentName,
              collegeName: snapshot?.collegeName,
              courseName: snapshot?.courseName,
              dateOfAdmission: snapshot?.dateOfAdmission,
              dateOfLeaving: snapshot?.dateOfLeaving,
              conductAndCharacter: snapshot?.conductAndCharacter,
            }
          : {},
      };
    }

    if (serial.startsWith('TC/')) {
      const tc = await this.tcRepo.findOne({ where: { tcNumber: serial } });
      if (!tc || !tc.documentHash) {
        throw new NotFoundException('Transfer Certificate not found');
      }
      const lookupSerial = tc.isDuplicate
        ? String(tc.snapshotData?.originalTcNumber ?? serial)
        : serial;
      const valid =
        tc.status === 'ISSUED' &&
        this.cryptoService.verifySignature(lookupSerial, tc.documentHash, sig);
      await this.auditService.log({
        documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
        documentId: tc.id,
        serialNumber: serial,
        action: DocumentAuditAction.VERIFIED,
        actorId: null,
        metadata: { valid },
      });
      return {
        valid,
        documentType: OfficialDocumentType.TRANSFER_CERTIFICATE,
        serialNumber: serial,
        status: tc.status,
        issuedAt: tc.issuedAt,
        summary: valid
          ? {
              applicationNumber: tc.snapshotData?.applicationNumber,
              studentName: tc.snapshotData?.studentName,
              collegeName: tc.snapshotData?.collegeName,
              courseName: tc.snapshotData?.courseName,
              isDuplicate: tc.isDuplicate,
            }
          : {},
      };
    }

    throw new BadRequestException('Unrecognized document serial format');
  }
}
