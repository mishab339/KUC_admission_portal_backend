import { CacheModule } from '@nestjs/cache-manager';
import { AllotmentWorkerModule } from '@/modules/allotment/worker/allotment-worker.module';
import {
  aiConfig,
  appConfig,
  bullmqConfig,
  redisConfig,
  databaseConfig,
  swaggerConfig,
} from '@/config';
import envValidation from '@/config/env.validation';
import { QueueModule } from '@/infrastructure/queue/queue.module';
import { ApplicantOptionModule } from '@/modules/applicant-option/applicant-option.module';
import { IndexComputationProcessor } from '@/modules/applicant-option/processors/index-computation.processor';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RankListWorkerModule } from '@/modules/rank-lists/worker/rank-list-worker.module';
import { DatabaseModule } from '@/database/database.module';

const ENV = process.env.NODE_ENV;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: !ENV ? '.env' : `.env.${ENV.trim()}.local`,
      load: [() => ({ backgroundWorker: true }), appConfig, databaseConfig, swaggerConfig, aiConfig, redisConfig, bullmqConfig],
      validationSchema: envValidation,
    }),
    CacheModule.register({ ttl: 300000, isGlobal: true }),
    ApplicantOptionModule,
    QueueModule,
    DatabaseModule,
    AllotmentWorkerModule,
    RankListWorkerModule,
  ],
  providers: [IndexComputationProcessor],
})
export class WorkersModule {}
