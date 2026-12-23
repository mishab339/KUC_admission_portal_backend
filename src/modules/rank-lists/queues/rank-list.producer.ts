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
  ) {}

  async getGenerationProgress(collegeCourseId: string) {
    const job = await this.generalRankListQueue.getJob(
      'paired-' + collegeCourseId,
    );
    return job
      ? {
          state: await job.getState(),
          progress: job.progress,
          attempts: job.attemptsMade,
        }
      : null;
  }

  async addToGeneralRankListQueue(
    targetIds: string[],
    triggeredBy: string | null,
  ): Promise<number> {
    const uniqueIds = [...new Set(targetIds)];
    if (!uniqueIds.length) return 0;
    await this.generalRankListQueue.addBulk(
      uniqueIds.map((collegeCourseId) => ({
        name: 'generate-rank-list',
        data: { collegeCourseId, triggeredBy } as RankListGenerationJobData,
        opts: {
          jobId: 'paired-' + collegeCourseId,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      })),
    );

    this.logger.log(
      `Queued rank list generation for ${targetIds.length} college courses`,
    );
    return uniqueIds.length;
  }

  async addToCategoryRankListQueue(
    triggeredBy: string | null,
    targetIds: string[],
  ) {
    return this.addToGeneralRankListQueue(targetIds, triggeredBy);
  }
}
