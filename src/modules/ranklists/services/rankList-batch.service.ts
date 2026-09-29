import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import { RankListService } from '@/modules/ranklists/services/rankList.service';
import { CategoryRankListService } from '@/modules/ranklists/services/category-rank-list.service';
import { GenerateRankListDto } from '@/modules/ranklists/dto/generat-category-rank-list.dto';

export const GENERAL_RANK_LIST_GENERATION_QUEUE = 'rank-list-generation';

export interface RankListGenerationJobData {
  collegeCourseId: string;
  triggeredBy: string | null;
}

export const CATEGORY_RANK_LIST_GENERATION_QUEUE =
  'category-rank-list-generation';

export interface CategoryRankListGenerationJobData {
  collegeCourseId: string;
  triggeredBy: string | null;
}

@Injectable()
export class RankListBatchService {
  private readonly logger = new Logger(RankListBatchService.name);

  constructor(
    @InjectQueue(GENERAL_RANK_LIST_GENERATION_QUEUE)
    private readonly generalRankListQueue: Queue,
    @InjectQueue(CATEGORY_RANK_LIST_GENERATION_QUEUE)
    private readonly categoryRankListQueue: Queue,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
  ) {}

  /**
   * Enqueues one ranklist-generation job per active college_course for a
   * round. Runs concurrently via the worker's concurrency setting rather
   * than sequentially — this is the piece that actually matters at
   * ~250 college_courses × thousands of candidates each.
   */

  async generateGeneralRankList(
    triggeredBy: string | null,
    dto?: GenerateRankListDto,
  ): Promise<number> {
    const targets = dto?.collegeCourseIds?.length
      ? dto.collegeCourseIds
      : (
          await this.collegeCourseRepo.find({
            select: ['id'],
            where: { isActive: true },
          })
        ).map((c) => c.id);

    await this.generalRankListQueue.addBulk(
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

  async generateCategoryRankList(
    triggeredBy: string | null,
    collegeCourseIds?: string[],
  ) {
    const targets = collegeCourseIds?.length
      ? collegeCourseIds
      : (
          await this.collegeCourseRepo.find({
            select: ['id'],
            where: { isActive: true },
          })
        ).map((c) => c.id);

    console.log(targets);
    await this.categoryRankListQueue.addBulk(
      targets.map((collegeCourseId) => ({
        name: 'generate-category-rank-list',
        data: {
          collegeCourseId,
          triggeredBy,
        } as CategoryRankListGenerationJobData,
        opts: { jobId: `category-${collegeCourseId}${Date.now()}` }, // idempotent — resubmitting the same round dedupes
      })),
    );

    this.logger.log(
      `Queued category rank list generation for ${targets.length} college courses`,
    );
    return targets.length;
  }
}

@Processor(CATEGORY_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 })
export class CategoryRankListGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(
    CategoryRankListGenerationProcessor.name,
  );
  constructor(
    private readonly categoryRankListService: CategoryRankListService,
  ) {
    super();
  }
  async process(job: Job<CategoryRankListGenerationJobData>): Promise<any> {
    const { collegeCourseId, triggeredBy } = job.data;
    this.logger.log(
      `Generating category rank list: collegeCourse=${collegeCourseId}`,
    );
    await this.categoryRankListService.generate(collegeCourseId,triggeredBy);
  }
}

@Processor(GENERAL_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 }) // lower than index-computation — each job is now heavier (full window-function pass)
export class RankListGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(RankListGenerationProcessor.name);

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
