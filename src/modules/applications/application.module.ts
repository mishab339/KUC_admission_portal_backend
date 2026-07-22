import { Module } from '@nestjs/common';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './services/application.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from './entities/application.entity';
import { ApplicantPersonalDetails } from './entities/applicant-personal-detail.entity';
import { User } from '../users/entities/user.entity';
import { ApplicationNumberService } from './services/application-number.service';
// import { CaptchaService } from './services/captcha.service';
// import { OtpService } from './services/otp.service';
import { StudentAuthService } from './services/student-auth.service';
import { RedisModule } from '@nestjs-modules/ioredis';
import { OtpLogs } from './entities/otp_logs.entity';
import { ApplicationSequence } from './entities/application-sequence.entity';
import { AuthModule } from '../auth/auth.module';
import { StateEntity } from '../master/entities/states.entity';
import { DistrictEntity } from '../master/entities/district.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Application,
      ApplicantPersonalDetails,
      User,
      // OtpLogs,
      ApplicationSequence,
      StateEntity,
      DistrictEntity,
    ]),
    AuthModule,
    // RedisModule.forRoot({
    //   type: 'single',
    //   options: {
    //     host: 'localhost',
    //     port: 6379,
    //   },
    // }),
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
