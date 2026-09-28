import { Module } from '@nestjs/common';
import { CorrectionRequestService } from './services/correction-request.service';
import { CorrectionRequestController } from './controllers/correction-request.controller';
import { AdminCorrectionRequestController } from './controllers/admin-correction-request.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorrectionRequest } from './entities/correction-request.entity';
import { CorrectionRequestMessage } from './entities/correction-request-message.entity';
import { CorrectionRequestAttachments } from './entities/correction-request-file.entity';
import { Application } from '../applications/entities/application.entity';
import { CorrectionController } from './correction.controller';
import { ApplicationModule } from '../applications/application.module';
import { FilesModule } from '../files/file.module';
import { SystemSettingsModule } from '../system-settings/system-settings.module';
import { ApplicantOption } from '../applicant-option/entities/applicant-option.entity';
import { OptionChangeRequest } from './entities/option-change-request.entity';
import { OptionChangesController } from './controllers/optoin-edit.controller';
import { OptionChangesService } from './services/option-change.service';
import { ApplicantOptionModule } from '../applicant-option/applicant-option.module';

// ADJUST: import your real Application entity + notification/mail modules
// import { NotificationModule } from '../notifications/notification.module';
// import { MailModule } from '../mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CorrectionRequest,
      CorrectionRequestMessage,
      CorrectionRequestAttachments,
      Application,
      ApplicantOption,
      OptionChangeRequest,
    ]),
    // NotificationModule,
    // MailModule,
    ApplicationModule,
    FilesModule,
    SystemSettingsModule,
    ApplicantOptionModule
  ],
  controllers: [
    CorrectionRequestController,
    AdminCorrectionRequestController,
    CorrectionController,
    OptionChangesController,
  ],
  providers: [CorrectionRequestService, OptionChangesService],
  exports: [CorrectionRequestService],
})
export class CorrectionModule {}

/**
 * Serve uploaded attachments as static files (or, better, through an
 * authenticated download endpoint that checks the requester owns the
 * application or is an admin before streaming the file — attachments can
 * contain personal documents like Aadhaar/certificates, so a plain static
 * file server is NOT appropriate here). Not included above since it
 * depends on how your existing document-upload module already handles
 * this — reuse that pattern rather than adding a second one.
 */
