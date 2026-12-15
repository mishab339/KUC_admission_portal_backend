import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { RankListQueueProducer } from '@/modules/rank-lists/queues/rank-list.producer';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forFeature([CollegeCourse]),
    BullModule.registerQueue({
      name: QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    }),
    BullModule.registerQueue({
      name: QUEUE_NAMES.CATEGORY_RANK_LIST_GENERATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    }),
  ],
  providers: [RankListQueueProducer],
  exports: [BullModule,RankListQueueProducer],
})
export default class RankListQueueModule {}
