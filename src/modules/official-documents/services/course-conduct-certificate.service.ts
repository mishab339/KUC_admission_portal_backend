import { certificateAdmissionDate, certificateDate } from './certificate-date';
import { pendingWithdrawal } from '@/modules/admission/entities/withdrawal-request.entity';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  CourseConductCertificate,
  ConductCertificateStatus,
} from '../entities/course-conduct-certificate.entity';
import {
  DocumentAuditAction,
  OfficialDocumentType,
} from '../entities/official-document-audit.entity';
import { IssueConductCertificateDto } from '../dto/course-conduct-certificate.dto';
import { AuthActor } from './allotment-memo.service';
import { ensureConductCertificate } from './ensure-conduct-certificate';
import { DocumentSequenceService } from './document-sequence.service';
import { DocumentCryptoService } from './document-crypto.service';
import { DocumentStorageHelper } from './document-storage-helper.service';
import { PdfGeneratorService } from './pdf-generator.service';
import { OfficialDocumentAuditService } from './official-document-audit.service';

@Injectable()
export class CourseConductCertificateService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sequence: DocumentSequenceService,
    private readonly crypto: DocumentCryptoService,
    private readonly storage: DocumentStorageHelper,
    private readonly pdf: PdfGeneratorService,
    private readonly audit: OfficialDocumentAuditService,
  ) {}

  private checkAccess(
    admission: Allotment,
    actor: AuthActor,
    staffOnly = false,
  ) {
    if (!actor.id) throw new ForbiddenException();
    if (actor.role === UserRole.ADMIN) return;
    if (
      actor.role === UserRole.COLLEGE &&
      admission.collegeCourse.college.userId === actor.id
    )
      return;
    if (
      !staffOnly &&
      actor.role === UserRole.APPLICANT &&
      admission.application.userId === actor.id
    )
      return;
    throw new ForbiddenException();
  }

  private requireAdmission(admission: Allotment) {
    if (admission.isTrial || ![
      AllotmentStatus.WITHDRAWN,
      AllotmentStatus.ADMISSION_CANCELLED,
      AllotmentStatus.UPGRADED_RELIEVED,
      AllotmentStatus.PERMANENT_ADMITTED,
      AllotmentStatus.TEMPORARY_ADMITTED,
    ].includes(admission.status))
      throw new BadRequestException('An admission is required');
  }

  request(allotmentId: string, actor: AuthActor) {
    return this.dataSource.transaction(async (manager) => {
      const admission = await manager.findOne(Allotment, {
        where: { id: allotmentId, isTrial: false },
        relations: { application: true, collegeCourse: { college: true } },
        lock: { mode: 'pessimistic_write' },
      });
      if (!admission) throw new NotFoundException('Admission not found');
      this.checkAccess(admission, actor);
      this.requireAdmission(admission);
      const certificate = await ensureConductCertificate(manager, allotmentId);
      return {
        id: certificate.id,
        status: certificate.status,
        certificateNumber: certificate.certificateNumber,
      };
    });
  }

  issue(id: string, dto: IssueConductCertificateDto, actor: AuthActor) {
    return this.dataSource.transaction(async (manager) => {
      const certificate = await manager.findOne(CourseConductCertificate, {
        where: { id },
        relations: {
          allotment: {
            application: { applicantProfile: true },
            collegeCourse: { college: true, course: true },
          },
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!certificate) throw new NotFoundException('CC not found');
      const admission = certificate.allotment;
      this.checkAccess(admission, actor, true);
      this.requireAdmission(admission);
      if (certificate.status !== ConductCertificateStatus.REQUESTED)
        throw new ConflictException('Only a pending CC can be issued');
      if (await pendingWithdrawal(manager, admission.id))
        throw new ConflictException('Complete the withdrawal review first');
      const { college, course } = admission.collegeCourse;
      const studentName = admission.application.applicantProfile?.fullName;
      const now = new Date();
      const dateOfAdmission = await certificateAdmissionDate(manager, admission);
      const issuedAt = certificateDate(now);
      if (
        !studentName ||
        !dto.conductAndCharacter?.trim() ||
        dto.dateOfLeaving < dateOfAdmission ||
        dto.dateOfLeaving > issuedAt
      )
        throw new BadRequestException(
          'Check the student name, conduct and period of study',
        );
      const year = Number(issuedAt.slice(0, 4));
      const sequence = await this.sequence.nextValue(
        'CC:' + year + ':' + college.id,
        manager,
      );
      const certificateNumber = this.sequence.formatSerial(
        'CC',
        year,
        sequence,
        college.collegeCode,
      );
      const snapshot = {
        certificateNumber,
        issuedAt,
        applicationNumber: admission.application.applicationNumber,
        studentName,
        collegeName: college.collegeName,
        courseName: course.courseName,
        dateOfAdmission,
        dateOfLeaving: dto.dateOfLeaving,
        conductAndCharacter: dto.conductAndCharacter.trim(),
      };
      const documentHash = this.crypto.computeSnapshotHash(snapshot);
      const buffer = await this.pdf.renderCourseConductCertificate({
        ...snapshot,
        documentHash,
      });
      const file = await this.storage.savePdfBuffer(
        buffer,
        certificateNumber.split('/').join('_') + '.pdf',
        DocumentType.CONDUCT_CERTIFICATE,
        manager,
      );
      await manager.update(CourseConductCertificate, id, {
        certificateNumber,
        status: ConductCertificateStatus.ISSUED,
        issuedAt: now,
        issuedBy: actor.id,
        snapshotData: snapshot,
        documentHash,
        fileId: file.id,
      });
      await this.audit.log(
        {
          documentType: OfficialDocumentType.COURSE_CONDUCT_CERTIFICATE,
          documentId: id,
          serialNumber: certificateNumber,
          action: DocumentAuditAction.ISSUED,
          actorId: actor.id,
        },
        manager,
      );
      return {
        id,
        certificateNumber,
        status: ConductCertificateStatus.ISSUED,
        issuedAt: now,
      };
    });
  }

  revoke(id: string, reason: string, actor: AuthActor) {
    if (actor.role !== UserRole.ADMIN) throw new ForbiddenException();
    return this.dataSource.transaction(async (manager) => {
      const certificate = await manager.findOne(CourseConductCertificate, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!certificate) throw new NotFoundException('CC not found');
      if (certificate.status !== ConductCertificateStatus.ISSUED)
        throw new ConflictException('Only an issued CC can be revoked');
      await manager.update(CourseConductCertificate, id, {
        status: ConductCertificateStatus.REVOKED,
        revokedReason: reason.trim(),
      });
      await this.audit.log(
        {
          documentType: OfficialDocumentType.COURSE_CONDUCT_CERTIFICATE,
          documentId: id,
          serialNumber: certificate.certificateNumber!,
          action: DocumentAuditAction.REVOKED,
          actorId: actor.id,
          metadata: { reason },
        },
        manager,
      );
      return { id, status: ConductCertificateStatus.REVOKED };
    });
  }

  async download(id: string, actor: AuthActor) {
    const certificate = await this.dataSource.manager.findOne(
      CourseConductCertificate,
      {
        where: { id },
        relations: {
          file: true,
          allotment: { application: true, collegeCourse: { college: true } },
        },
      },
    );
    if (!certificate) throw new NotFoundException('CC not found');
    this.checkAccess(certificate.allotment, actor);
    if (
      certificate.status !== ConductCertificateStatus.ISSUED ||
      !certificate.file ||
      !certificate.certificateNumber
    )
      throw new ConflictException('CC unavailable');
    const buffer = await this.storage.readStoredPdf(certificate.file);
    await this.audit.log({
      documentType: OfficialDocumentType.COURSE_CONDUCT_CERTIFICATE,
      documentId: id,
      serialNumber: certificate.certificateNumber,
      action: DocumentAuditAction.DOWNLOADED,
      actorId: actor.id,
    });
    return {
      buffer,
      fileName: certificate.certificateNumber.split('/').join('_') + '.pdf',
    };
  }
}
