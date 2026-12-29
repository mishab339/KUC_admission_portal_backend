import { SectionStaffModule } from '@/modules/section-staffs/section-staffs.module';
import { Module } from '@nestjs/common';
import { CorrectionRequestService } from '@/modules/correction/services/correction-request.service';
import { CorrectionRequestController } from '@/modules/correction/controllers/correction-request.controller';
import { AdminCorrectionRequestController } from '@/modules/correction/controllers/admin-correction-request.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import { CorrectionRequestMessage } from '@/modules/correction/entities/correction-request-message.entity';
import { CorrectionRequestAttachments } from '@/modules/correction/entities/correction-request-file.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { CorrectionController } from '@/modules/correction/correction.controller';
import { ApplicationModule } from '@/modules/applications/application.module';
import { FilesModule } from '@/modules/files/file.module';
import { SystemSettingsModule } from '@/modules/system-settings/system-settings.module';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import { OptionCorrectionRequestService } from '@/modules/correction/services/option-correction-request.service';
import { ApplicantOptionModule } from '@/modules/applicant-option/applicant-option.module';
import { OptionCorrectionRequestController } from '@/modules/correction/controllers/optoin-correction-request.controller';

// ADJUST: import your real Application entity + notification/mail modules
// import { NotificationModule } from '@/modules/notifications/notification.module';
// import { MailModule } from '@/modules/mail/mail.module';

@Module({
  imports: [
    SectionStaffModule,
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
    OptionCorrectionRequestController,
  ],
  providers: [CorrectionRequestService, OptionCorrectionRequestService],
  exports: [CorrectionRequestService],
})
export class CorrectionModule {}
