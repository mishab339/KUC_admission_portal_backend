import { CollegeDefectController } from './controllers/college-defect.controller';
import { SectionDefectMemoController } from './controllers/section-defect-memo.controller';
import { SectionDefectMemoService } from './services/section-defect-memo.service';
import { RecognitionCertificateService } from '@/modules/official-documents/services/recognition-certificate.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { FilesModule } from '@/modules/files/file.module';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { DocumentSequence } from '@/modules/official-documents/entities/document-sequence.entity';
import { OfficialDocumentAudit } from '@/modules/official-documents/entities/official-document-audit.entity';
import { AllotmentMemo } from '@/modules/official-documents/entities/allotment-memo.entity';
import {
  DefectMemo,
  DefectMemoItem,
} from '@/modules/official-documents/entities/defect-memo.entity';
import { TransferCertificate } from '@/modules/official-documents/entities/transfer-certificate.entity';
import { DocumentSequenceService } from '@/modules/official-documents/services/document-sequence.service';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';
import { PdfGeneratorService } from '@/modules/official-documents/services/pdf-generator.service';
import { DocumentStorageHelper } from '@/modules/official-documents/services/document-storage-helper.service';
import { OfficialDocumentAuditService } from '@/modules/official-documents/services/official-document-audit.service';
import { AllotmentMemoService } from '@/modules/official-documents/services/allotment-memo.service';
import { DefectMemoService } from '@/modules/official-documents/services/defect-memo.service';
import { TransferCertificateService } from '@/modules/official-documents/services/transfer-certificate.service';
import { DocumentVerificationService } from '@/modules/official-documents/services/document-verification.service';
import { OfficialDocumentsController } from '@/modules/official-documents/controllers/official-documents.controller';

import { AdmissionModule } from '@/modules/admission/admission.module';

import {CourseConductCertificate} from './entities/course-conduct-certificate.entity';
import {CourseConductCertificateService} from './services/course-conduct-certificate.service';
@Module({
  imports: [
    AdmissionModule,
    ScheduleModule.forRoot(),
    FilesModule,
    TypeOrmModule.forFeature([
      DocumentSequence,
      OfficialDocumentAudit,
      AllotmentMemo,
      DefectMemo,
      DefectMemoItem,
      TransferCertificate,
      CourseConductCertificate,
      Allotment,
      Application,
      SectionStaff,
    ]),
  ],
  controllers: [CollegeDefectController, OfficialDocumentsController, SectionDefectMemoController],
  providers: [
    SectionDefectMemoService,
    RecognitionCertificateService,
    DocumentSequenceService,
    DocumentCryptoService,
    PdfGeneratorService,
    DocumentStorageHelper,
    OfficialDocumentAuditService,
    AllotmentMemoService,
    DefectMemoService,
    TransferCertificateService,
    CourseConductCertificateService,
    DocumentVerificationService,
  ],
  exports: [
    AllotmentMemoService,
    DefectMemoService,
    TransferCertificateService,
    DocumentVerificationService,
  ],
})
export class OfficialDocumentsModule {}
