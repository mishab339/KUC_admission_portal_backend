import { HealthController } from './infrastructure/health.controller';
import { PermissionGuard } from '@/modules/auth/guards/permission.guard';
import { AppController } from '@/app.controller';
import { Module } from '@nestjs/common';
import { AppService } from '@/app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import envValidation from '@/config/env.validation';
import { ServeStaticModule } from '@nestjs/serve-static';
import { MasterDataModule } from '@/modules/location/location.module';
import { CollegesModule } from '@/modules/colleges/colleges.module';
import { CourseModule } from '@/modules/courses/courses.module';
import { AnnouncementModule } from '@/modules/announcements/announcements.module';
import { SectionStaffModule } from '@/modules/section-staffs/section-staffs.module';
import {
  aiConfig,
  appConfig,
  bullmqConfig,
  redisConfig,
  databaseConfig,
  swaggerConfig,
} from '@/config';
import { AuthModule } from '@/modules/auth/auth.module';
import { UserModule } from '@/modules/users/users.module';
import { NotificationModule } from '@/modules/notifications/notification.module';
import { ApplicationModule } from '@/modules/applications/application.module';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { HttpExceptionFilter } from '@/common/filters/http-exception.filter';
import { AuditLogModule } from './modules/audit-logs/audit-log.module';
import { AuditLogGuard } from './modules/audit-logs/audit-log.guard';
import { AuditLogController } from './modules/audit-logs/audit-log.controller';
import { AIModule } from '@/common/ai/ai.module';
import { join, resolve } from 'path';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import { DocumentModule } from '@/modules/documents/documents.module';
import { AcademicModule } from '@/modules/academics/academics.module';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { CorrectionModule } from '@/modules/correction/correction.module';
import { ApplicantOptionModule } from '@/modules/applicant-option/applicant-option.module';
import { RankListModule } from '@/modules/rank-lists/rank-list.module';
import { SystemSettingsModule } from '@/modules/system-settings/system-settings.module';
import { SeatMatrixModule } from '@/modules/seat-matrix/seat-matrix.module';
import { AllotmentModule } from '@/modules/allotment/allotment.module';
import { NomineeModule } from '@/modules/nominee/nominee.module';
import { AdmissionModule } from '@/modules/admission/admission.module';
import { OfficialDocumentsModule } from '@/modules/official-documents/official-documents.module';
import { QueueModule } from '@/infrastructure/queue/queue.module';
import { RedisModule } from '@/infrastructure/redis/redis.module';
import { DatabaseModule } from '@/database/database.module';

const ENV = process.env.NODE_ENV;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: !ENV ? '.env' : `.env.${ENV.trim()}.local`,
      load: [appConfig, databaseConfig, swaggerConfig, aiConfig, redisConfig, bullmqConfig],
      validationSchema: envValidation,
    }),

    ServeStaticModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const uploads = config.get<string>('UPLOAD_PATH', './uploads');
        if (config.get('NODE_ENV') !== 'production')
          return [{ rootPath: join(__dirname, '..', 'uploads'), serveRoot: '/uploads' }];
        // Public notices only. Never expose the entire applicant upload directory.
        return ['announcements', 'flash-news', 'notice'].map(folder => ({
          rootPath: resolve(uploads, folder),
          serveRoot: '/uploads/' + folder,
          serveStaticOptions: { index: false as const, redirect: false },
        }));
      },
    }),

    DatabaseModule,
    CacheModule.register({ ttl: 300000, isGlobal: true }),
    RedisModule,
    QueueModule,

    AIModule,
    NotificationModule,
    UserModule,
    AuthModule,
    MasterDataModule,
    CollegesModule,
    CourseModule,
    AnnouncementModule,
    SectionStaffModule,
    ApplicantModule,
    ApplicationModule,
    AcademicModule,
    DocumentModule,
    CorrectionModule,
    ApplicantOptionModule,
    RankListModule,
    CorrectionModule,
    SystemSettingsModule,
    SeatMatrixModule,
    AllotmentModule,
    NomineeModule,
    OfficialDocumentsModule,
    AdmissionModule,
    AuditLogModule,
  ],
  controllers: [AppController, AuditLogController, HealthController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: AuditLogGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
})
export class AppModule {}
