import {
  aiConfig,
  appConfig,
  bullmqConfig,
  databaseConfig,
  swaggerConfig,
} from '@/config';
import envValidation from '@/config/env.validation';
import { QueueModule } from '@/infrastructure/queue/queue.module';
import { NotificationModule } from '@/modules/notifications/notification.module';
import { RedisModule } from '@nestjs-modules/ioredis';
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
      load: [appConfig, databaseConfig, swaggerConfig, aiConfig, bullmqConfig],
      validationSchema: envValidation,
    }),
    RedisModule,
    QueueModule,
    DatabaseModule,
    // AllotmentModule,
    NotificationModule,
    RankListWorkerModule,
  ],
})
export class WorkersModule {}
