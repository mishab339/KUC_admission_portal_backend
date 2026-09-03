import { Module } from '@nestjs/common';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './services/application.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from './entities/application.entity';
import { User } from '../users/entities/user.entity';
import { ApplicationNumberService } from './services/application-number.service';
import { RedisModule } from '@nestjs-modules/ioredis';
import { ApplicationSequence } from './entities/application-sequence.entity';
import { AuthModule } from '../auth/auth.module';
import { ApplicantDocument } from './entities/applicant-document.entity';
import { FilesModule } from '../files/file.module';
import RuleModule from '../rules/rule.module';
import { ApplicantModule } from '../applicant/applicant.module';
import { UserModule } from '../users/users.module';
import { ReservationModule } from '../reservation/reservation.module';
import { DocumentModule } from '../documents/documents.module';
import { AcademicModule } from '../academics/academics.module';
import { EligibilityService } from './services/eligibility.service';
import { ApplicantAcademic } from '../academics/entities/applicant-academic.entity';
import { ApplicantReservation } from '../reservation/entities/applicant-reservation.entity';
import { ApplicantProfile } from '../applicant/entities/applicant-profile.entity';
import { CollegeCourse } from '../colleges/entities/college-course.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Application,
      ApplicantAcademic,
      ApplicationSequence,
      ApplicantReservation,
      ApplicantProfile,
      ApplicantDocument,
      CollegeCourse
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
  controllers: [ApplicationController],
  providers: [ApplicationService, ApplicationNumberService, EligibilityService],
  exports: [ApplicationService, ApplicationNumberService, EligibilityService],
})
export class ApplicationModule {}
