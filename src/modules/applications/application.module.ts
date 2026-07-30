import { Module } from '@nestjs/common';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './services/application.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from './entities/application.entity';
import { User } from '../users/entities/user.entity';
import { ApplicationNumberService } from './services/application-number.service';
import { StudentAuthService } from './services/student-auth.service';
import { RedisModule } from '@nestjs-modules/ioredis';
import { OtpLogs } from './entities/otp_logs.entity';
import { ApplicationSequence } from './entities/application-sequence.entity';
import { AuthModule } from '../auth/auth.module';
import { StateEntity } from '../master/entities/states.entity';
import { DistrictEntity } from '../master/entities/district.entity';
import { ApplicantAcademicSummary } from './entities/applicant-academic-summery.entity';
import { ApplicantMiscDetails } from './entities/applicant-misc.entity';
import { ApplicantReservation } from './entities/applicant-reservation.entity';
import { ApplicantSubjectMark } from './entities/applicant-subject-mark.entity';
import { BoardStreamMapping } from '../master/entities/board-stream-mapping.entity';
import { BoardsStreamSubjectMapping } from '../master/entities/board-stream-subject-mapping.entity';
import { BoardStreamSectionConfig } from '../master/entities/board-stream-section-config.entity';
import { ApplicantDocument } from './entities/applicant-document.entity';
import { FilesModule } from '../files/file.module';
import RuleModule from '../rules/rule.module';
import { ApplicantProfile } from './entities/applicant-personal-detail.entity';
import { ApplicantModule } from '../applicant/applicant.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Application,
      ApplicantProfile,
      User,
      // OtpLogs,
      ApplicationSequence,
      StateEntity,
      DistrictEntity,
      ApplicantAcademicSummary,
      ApplicantMiscDetails,
      ApplicantReservation,
      ApplicantSubjectMark,
      BoardStreamMapping,
      BoardsStreamSubjectMapping,
      BoardStreamSectionConfig,
      ApplicantDocument,
    ]),
    AuthModule,
    // RedisModule.forRoot({
    //   type: 'single',
    //   options: {
    //     host: 'localhost',
    //     port: 6379,
    //   },
    // }),
    FilesModule,
    RuleModule,
    ApplicantModule,
  ],
  controllers: [ApplicationController],
  providers: [
    ApplicationService,
    ApplicationNumberService,
    // CaptchaService,
    StudentAuthService,
  ],
})
export class ApplicationModule {}
