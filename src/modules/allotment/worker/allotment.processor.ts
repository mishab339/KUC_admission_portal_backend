// import { JOB_NAMES, QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
// import {
//   ALLOTMENT_QUEUE,
//   AllotmentRunService,
// } from '@/modules/allotment/services/allotment.claude.service';
// import { Processor, WorkerHost } from '@nestjs/bullmq';
// import { Job } from 'bullmq';

import { JOB_NAMES, QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import {
  AllotmentBatchJobData,
  AllotmentDispatchJobData,
  AllotmentFinalizeJobData,
} from '@/modules/allotment/interfaces/allotment.interface';
import { AllotmentQueueProducer } from '@/modules/allotment/queues/allotment.producer';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Job, UnrecoverableError } from 'bullmq';

// /**
//  * Concurrency 1: one allotment run at a time. Deploy this as its own worker
//  * process (separate from the API) so a 100k-applicant run cannot starve requests.
//  */
// @Processor(QUEUE_NAMES.ALLOTMENT_QUEUE, { concurrency: 1, lockDuration: 10 * 60 * 1000 })
// export class AllotmentProcessor extends WorkerHost {
//   constructor(private readonly allotmentRunService: AllotmentRunService) {
//     super();
//   }

//   async process(job: Job<{ roundId: number; actor: string }>) {
//     switch (job.name) {
//       case JOB_NAMES.ALLOTMENT.EXECUTE:
//         await this.allotmentRunService.executeRun(job.data.roundId, job.data.actor);
//         break;

//       default:
//         throw new Error(`Unknown job: ${job.name}`);
//     }
//   }
// }

@Processor(QUEUE_NAMES.ALLOTMENT_QUEUE, {
  concurrency: 3, // Adjust based on DB connection pool size
  lockDuration: 120_000, // 2 min lock per batch
})
export class AllotmentProcessor extends WorkerHost {
  private readonly logger = new Logger(AllotmentProcessor.name);
  constructor(
    private readonly allotmentRoundService: AllotmentRoundService,
    private readonly allotmentProducer: AllotmentQueueProducer,
  ) {
    super();
  }

  async process(
    job: Job<
      | AllotmentDispatchJobData
      | AllotmentBatchJobData
      | AllotmentFinalizeJobData
    >,
  ): Promise<any> {
    try {
      switch (job.name) {
        case JOB_NAMES.ALLOTMENT.DISPATCH:
          await this.handleDispatch(job as Job<AllotmentDispatchJobData>);
          break;

        case JOB_NAMES.ALLOTMENT.EXECUTE_BATCH:
          await this.handleBatch(job as Job<AllotmentBatchJobData>);
          break;

        case JOB_NAMES.ALLOTMENT.FINALIZE:
          await this.handleFinalize(job as Job<AllotmentFinalizeJobData>);
          break;

        default:
          throw new UnrecoverableError(`Unknown allotment job: ${job.name}`);
      }
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }

  private async handleDispatch(
    job: Job<AllotmentDispatchJobData>,
  ): Promise<void> {
    const { roundId, actor, batchSize } = job.data;
    this.logger.log(`Dispatching allotment batches for round=${roundId}`);

    // 1. Validate round exists (throws NotFoundException -> UnrecoverableError if missing)
    const round = await this.allotmentRoundService.findOne(roundId);
    if (!round) {
      throw new NotFoundException('Allotment round not found');
    }

    // 2. Load only IDs (lightweight query) to split into batches
    // Replace with your real ID loader query:
    const itemIds: string[] = [];

    if (itemIds.length === 0) {
      this.logger.warn(`No items to allot for round=${roundId}`);
      return;
    }

    await this.allotmentProducer.enqueueBatches(
      round.id,
      actor,
      Date.now(),
      itemIds,
      batchSize,
    );
  }

  private async handleBatch(job: Job<AllotmentBatchJobData>): Promise<void> {
    const { roundId, batchIndex, totalBatches, itemIds } = job.data;
    this.logger.log(
      `Processing round=${roundId} batch ${batchIndex + 1}/${totalBatches} (${itemIds.length} items)`,
    );

    await job.updateProgress(0);

    // Execute idempotent DB transaction for `itemIds` here
    // e.g. await this.allotmentExecutionService.processBatch(roundId, itemIds, actor);

    await job.updateProgress(100);
  }

  private async handleFinalize(
    job: Job<AllotmentFinalizeJobData>,
  ): Promise<void> {
    const { roundId } = job.data;
    this.logger.log(`Finalizing allotment for round=${roundId}`);
    // Mark round status as ALLOTMENT_PUBLISHED / compute summaries
  }

  @OnWorkerEvent('failed')
  onFail(job: Job | undefined, error: Error) {
    this.logger.error(
      `Job failed [id=${job?.id}, name=${job?.name}, attempt=${job?.attemptsMade}]: ${error.message}`,
      error.stack,
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string) {
    this.logger.warn(`Job stalled [id=${jobId}] — check lockDuration/DB load`);
  }
}
