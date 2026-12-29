import { AdmissionPaymentService } from './services/admission-payment.service';
import { AdmissionPaymentController } from './admission-payment.controller';
import { SectionPaymentController } from './section-payment.controller';
import { ApplicantRegistrationController } from './applicant-registration.controller';
import { SectionStaffModule } from '@/modules/section-staffs/section-staffs.module';
import { SectionApplicationsController } from './section-applications.controller';
import { PaymentReportController } from './payment-report.controller';
import { PaymentReportService } from './services/payment-report.service';
import { AdminApplicationsController } from './admin-applications.controller';
import { AdminApplicationsService } from './services/admin-applications.service';
import { ApplicationPrintService } from './services/application-print.service';
import { ApplicationPaymentController } from './application-payment.controller';
import { ApplicationPaymentService } from './services/application-payment.service';
import { ApplicationPayment } from './entities/application-payment.entity';
import { SubmissionService } from './services/submission.service';
import { MailModule } from '@/modules/mail/mail.module';
import { Module } from '@nestjs/common';
import { ApplicationController } from '@/modules/applications/application.controller';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import { User } from '@/modules/users/entities/user.entity';
import { ApplicationNumberService } from '@/modules/applications/services/application-number.service';
import { RedisModule } from '@nestjs-modules/ioredis';
import { ApplicationSequence } from '@/modules/applications/entities/application-sequence.entity';
import { AuthModule } from '@/modules/auth/auth.module';
import { ApplicantDocument } from '@/modules/applications/entities/applicant-document.entity';
import { FilesModule } from '@/modules/files/file.module';
import RuleModule from '@/modules/rules/rule.module';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import { UserModule } from '@/modules/users/users.module';
import { ReservationModule } from '@/modules/reservation/reservation.module';
import { DocumentModule } from '@/modules/documents/documents.module';
import { AcademicModule } from '@/modules/academics/academics.module';
import { EligibilityService } from '@/modules/applications/services/eligibility.service';
import { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

@Module({
  imports: [
    SectionStaffModule,
    MailModule,
    TypeOrmModule.forFeature([
      Application,
      ApplicationPayment,
      ApplicantAcademic,
      ApplicationSequence,
      ApplicantReservation,
      ApplicantProfile,
      ApplicantDocument,
      CollegeCourse,
    ]),
    AuthModule,
    UserModule,
    FilesModule,
    RuleModule,
    ApplicantModule,
    ReservationModule,
    AcademicModule,
    DocumentModule,
  ],
  controllers: [
    AdminApplicationsController,
    SectionApplicationsController,
    ApplicationController,
    ApplicantRegistrationController,
    AdmissionPaymentController,
    ApplicationPaymentController,
    PaymentReportController,
    SectionPaymentController,
  ],
  providers: [
    AdminApplicationsService,
    ApplicationPrintService,
    AdmissionPaymentService,
    ApplicationPaymentService,
    PaymentReportService,
    SubmissionService,
    ApplicationService,
    ApplicationNumberService,
    EligibilityService,
  ],
  exports: [ApplicationService, ApplicationNumberService, EligibilityService],
})
export class ApplicationModule {}
