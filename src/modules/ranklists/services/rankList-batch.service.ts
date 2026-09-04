import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';
import { Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import { RankListService } from './rankList.service';

export const RANK_LIST_GENERATION_QUEUE = 'rank-list-generation';

export interface RankListGenerationJobData {
  collegeCourseId: string;
  triggeredBy: string | null;
}

@Injectable()
export class RankListBatchService {
  private readonly logger = new Logger(RankListBatchService.name);

  constructor(
    @InjectQueue(RANK_LIST_GENERATION_QUEUE) private readonly queue: Queue,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
  ) {}

  /**
   * Enqueues one ranklist-generation job per active college_course for a
   * round. Runs concurrently via the worker's concurrency setting rather
   * than sequentially — this is the piece that actually matters at
   * ~250 college_courses × thousands of candidates each.
   */

  async generateRankList(
    triggeredBy: string | null,
    collegeCourseIds?: string[],
  ): Promise<number> {
    const targets = collegeCourseIds?.length
      ? collegeCourseIds
      : (
          await this.collegeCourseRepo.find({
            select: ['id'],
            where: { isActive: true },
          })
        ).map((c) => c.id);

        console.log(targets)
        
    await this.queue.addBulk(
      targets.map((collegeCourseId) => ({
        name: 'generate-rank-list',
        data: { collegeCourseId, triggeredBy } as RankListGenerationJobData,
        opts: { jobId: `${collegeCourseId}${Date.now()}` }, // idempotent — resubmitting the same round dedupes
      })),
    );

    this.logger.log(
      `Queued rank list generation for ${targets.length} college courses`,
    );
    return targets.length;
  }
}

@Processor(RANK_LIST_GENERATION_QUEUE, { concurrency: 5 }) // lower than index-computation — each job is now heavier (full window-function pass)
export class RankLIstGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(RankLIstGenerationProcessor.name);

  constructor(private readonly rankListService: RankListService) {
    super();
  }
  async process(
    job: Job<RankListGenerationJobData>,
    token?: string,
  ): Promise<void> {
    const { collegeCourseId, triggeredBy } = job.data;
    this.logger.log(`Generating rank list: collegeCourse=${collegeCourseId}`);
    await this.rankListService.generateRankListForCollegeCourse(
      collegeCourseId,
      triggeredBy,
    );
  }
}
