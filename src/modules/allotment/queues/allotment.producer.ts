import { JOB_NAMES, QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import {
  AllotmentBatchJobData,
  AllotmentDispatchJobData,
  AllotmentFinalizeJobData,
} from '@/modules/allotment/interfaces/allotment.interface';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class AllotmentQueueProducer {
  private readonly logger = new Logger(AllotmentQueueProducer.name);
  private static readonly DEFAULT_BATCH_SIZE = 500;
  private static readonly REDIS_BULK_CHUNK = 500;
  constructor(
    @InjectQueue(QUEUE_NAMES.ALLOTMENT_QUEUE)
    private readonly queue: Queue,
  ) {}

  async addAllotmentExecutionJob(
    roundId: number,
    actor: string,
    version: number,
  ) {
    return this.queue.add(
      JOB_NAMES.ALLOTMENT.EXECUTE_BATCH,
      { roundId, actor },
      {
        jobId: `run-${roundId}-v${version}`,
        attempts: 1,
        // backoff: {
        //   type: 'exponential',
        //   delay: 5000,
        // },
        removeOnComplete: 100,
        removeOnFail: false,
      },
    );
  }

  async enqueueRoundDispatch(
    roundId: string,
    actor: string,
    version: number,
    batchSize = AllotmentQueueProducer.DEFAULT_BATCH_SIZE,
  ) {
    const payload: AllotmentDispatchJobData = { roundId, actor, batchSize };
    return this.queue.add(JOB_NAMES.ALLOTMENT.DISPATCH, payload, {
      jobId: `allotment-dispatch-${roundId}-v${version}`,
    });
  }

  async enqueueBatches(
    roundId: string,
    actor: string,
    version: number,
    allItemIds: string[],
    batchSize = AllotmentQueueProducer.DEFAULT_BATCH_SIZE,
  ): Promise<{ totalBatches: number; totalItems: number }> {
    if (allItemIds.length === 0) {
      return { totalBatches: 0, totalItems: 0 };
    }

    const batches: string[][] = [];
    for (let i = 0; i < allItemIds.length; i += batchSize) {
      batches.push(allItemIds.slice(i, i + batchSize));
    }

    const totalBatches = batches.length;
    const jobs = batches.map((itemIds, batchIndex) => {
      const data: AllotmentBatchJobData = {
        roundId,
        actor,
        batchIndex,
        totalBatches,
        itemIds,
      };

      return {
        name: JOB_NAMES.ALLOTMENT.EXECUTE_BATCH,
        data,
        opts: {
          jobId: `allotment-${roundId}-v${version}-batch-${batchIndex}`,
        },
      };
    });

    for (
      let i = 0;
      i < jobs.length;
      i += AllotmentQueueProducer.REDIS_BULK_CHUNK
    ) {
      await this.queue.addBulk(
        jobs.slice(i, i + AllotmentQueueProducer.REDIS_BULK_CHUNK),
      );
    }
    this.logger.log(
      `Enqueued ${totalBatches} allotment batches (${allItemIds.length} items) for round=${roundId}`,
    );

    return { totalBatches, totalItems: allItemIds.length };
  }

  async enqueueFinalize(roundId: string, actor: string, version: number) {
    const payload: AllotmentFinalizeJobData = { roundId, actor };
    await this.queue.add(JOB_NAMES.ALLOTMENT.FINALIZE, payload, {
      jobId: `allotment-finalize-${roundId}-v${version}`,
    });
  }
}
