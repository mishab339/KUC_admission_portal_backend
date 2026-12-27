import { Module, Global } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ConnectionOptions } from 'bullmq';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          ...config.getOrThrow<ConnectionOptions>('bullmq.connection'),
          maxRetriesPerRequest: config.get('backgroundWorker') ? null : 1,
        },
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
