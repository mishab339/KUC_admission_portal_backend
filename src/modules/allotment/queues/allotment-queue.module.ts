// import { Module } from '@nestjs/common';
// import { BullModule } from '@nestjs/bullmq';
// import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
// import { AllotmentProcessor } from '@/modules/allotment/queues/allotment.processor';
// import { AllotmentQueueProducer } from '@/modules/allotment/queues/allotment.producer';

// @Module({
//   imports: [
//     BullModule.registerQueue({
//       name: QUEUE_NAMES.ALLOTMENT_QUEUE,
//     }),
//   ],
//   providers: [AllotmentQueueProducer],
//   exports: [AllotmentQueueProducer],
// })
// export class AllotmentQueueModule {}

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { AllotmentQueueProducer } from '@/modules/allotment/queues/allotment.producer';

@Module({
  imports: [
    BullModule.registerQueue({
      name: QUEUE_NAMES.ALLOTMENT_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 2000 },
      },
    }),
  ],
  providers: [AllotmentQueueProducer],
  exports: [BullModule, AllotmentQueueProducer],
})
export class AllotmentQueueModule {}