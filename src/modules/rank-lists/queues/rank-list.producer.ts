import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { RankListGenerationJobData } from '@/modules/rank-lists/interfaces/rank-list.interface';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class RankListQueueProducer {
  private readonly logger = new Logger(RankListQueueProducer.name);

  constructor(
    @InjectQueue(QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE)
    private readonly generalRankListQueue: Queue,
    @InjectQueue(QUEUE_NAMES.CATEGORY_RANK_LIST_GENERATION_QUEUE)
    private readonly categoryRankListQueue: Queue,
  ) {}

  /**
   * Enqueues one ranklist-generation job per active college_course for a
   * round. Runs concurrently via the worker's concurrency setting rather
   * than sequentially — this is the piece that actually matters at
   * ~250 college_courses × thousands of candidates each.
   */

  async addToGeneralRankListQueue(
    targetIds: string[],
    triggeredBy: string | null,
    batchKey = Date.now(),
  ): Promise<number> {
    if (targetIds.length === 0) return 0;
    await this.generalRankListQueue.addBulk(
      targetIds.map((collegeCourseId) => ({
        name: 'generate-rank-list',
        data: { collegeCourseId, triggeredBy } as RankListGenerationJobData,
        opts: { jobId: `${collegeCourseId}${batchKey}` }, // idempotent — resubmitting the same round dedupes
      })),
    );

    this.logger.log(
      `Queued rank list generation for ${targetIds.length} college courses`,
    );
    return targetIds.length;
  }

  async addToCategoryRankListQueue(
    triggeredBy: string | null,
    targetIds: string[],
    batchKey = Date.now(),
  ) {
    if (targetIds.length === 0) return 0;
    await this.categoryRankListQueue.addBulk(
      targetIds.map((collegeCourseId) => ({
        name: 'generate-category-rank-list',
        data: {
          collegeCourseId,
          triggeredBy,
        } as RankListGenerationJobData,
        opts: { jobId: `category-${collegeCourseId}${batchKey}` }, // idempotent — resubmitting the same round dedupes
      })),
    );

    this.logger.log(
      `Queued category rank list generation for ${targetIds.length} college courses`,
    );
    return targetIds.length;
  }
}
