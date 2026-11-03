import { AppController } from '@/app.controller';
import { Module } from '@nestjs/common';
import { AppService } from '@/app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import envValidation from '@/config/env.validation';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { CollegesModule } from '@/modules/colleges/colleges.module';
import { CourseModule } from '@/modules/courses/courses.module';
import { AnnouncementModule } from '@/modules/announcements/announcements.module';
import { SectionStaffModule } from '@/modules/section-staffs/section-staffs.module';
import { appConfig, databaseConfig, swaggerConfig } from '@/config';
import { AuthModule } from '@/modules/auth/auth.module';
import { UserModule } from '@/modules/users/users.module';
import { NotificationModule } from '@/modules/notifications/notification.module';
import { ApplicationModule } from '@/modules/applications/application.module';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { HttpExceptionFilter } from '@/common/filters/http-exception.filter';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import aiConfig from '@/config/ai.config';
import { AIModule } from '@/common/ai/ai.module';
import { join } from 'path';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import { DocumentModule } from '@/modules/documents/documents.module';
import { AcademicModule } from '@/modules/academics/academics.module';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { CorrectionModule } from '@/modules/correction/correction.module';
import { ApplicantOptionModule } from '@/modules/applicant-option/applicant-option.module';
import { BullModule } from '@nestjs/bullmq';
import { RankListModule } from '@/modules/ranklists/rankLIst.module';
import { SystemSettingsModule } from '@/modules/system-settings/system-settings.module';
import { SeatMatrixModule } from '@/modules/seat-matrix/seat-matrix.module';
import { RedisModule } from '@/common/redis/redis.module';
import { AllotmentModule } from './modules/allotment/allotment.module';
import { NomineeModule } from './modules/nominee/nominee.module';

const ENV = process.env.NODE_ENV;
console.log(ENV);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: !ENV ? '.env' : `.env.${ENV.trim()}.local`,
      load: [appConfig, databaseConfig, swaggerConfig, aiConfig],
      validationSchema: envValidation,
    }),

    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get('database.username'),
        password: configService.get('database.password'),
        database: configService.get('database.name'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        autoLoadEntities: configService.get<boolean>('database.autoLoadEntities') ?? true,
        namingStrategy: configService.get('database.namingStrategy'),
        synchronize: process.env.NODE_ENV !== 'production',
        logging: false,
      }),
    }),

    CacheModule.register({ ttl: 300000, isGlobal: true }),
    RedisModule,

    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get('REDIS_HOST'),
          port: config.get<number>('REDIS_PORT'),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    AIModule,
    NotificationModule,
    UserModule,
    AuthModule,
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
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
