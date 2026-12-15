import {
  InjectQueue,
  OnWorkerEvent,
  Processor,
  WorkerHost,
} from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Repository } from 'typeorm';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { GeneralRankListService } from '@/modules/rank-lists/services/general-rank-list.service';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { RankListGenerationJobData } from '@/modules/rank-lists/interfaces/rank-list.interface';


@Processor(QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 }) // lower than index-computation — each job is now heavier (full window-function pass)
export class GeneralRankListGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(GeneralRankListGenerationProcessor.name);

  constructor(private readonly rankListService: GeneralRankListService) {
    super();
  }
  async process(
    job: Job<RankListGenerationJobData>,
    token?: string,
  ): Promise<void> {
    const { collegeCourseId, triggeredBy } = job.data;
    this.logger.log(`Generating rank list: collegeCourse=${collegeCourseId}`);
    try {
      await this.rankListService.generateGeneralRankListForCollegeCourse(
        collegeCourseId,
        triggeredBy,
      );
    } catch (error: any) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw new UnrecoverableError(error.message); // Skip retries immediately
      }
      throw error; // Retry transient DB/network errors
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error) {
    this.logger.error(
      `General rank list job failed [id=${job?.id}, attempt=${job?.attemptsMade}]: ${error.message}`,
      error.stack,
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string) {
    this.logger.warn(`General rank list job stalled [id=${jobId}]`);
  }
}

@Processor(QUEUE_NAMES.CATEGORY_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 })
export class CategoryRankListGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(
    CategoryRankListGenerationProcessor.name,
  );
  constructor(
    private readonly categoryRankListService: CategoryRankListService,
  ) {
    super();
  }
  async process(job: Job<RankListGenerationJobData>): Promise<any> {
    const { collegeCourseId, triggeredBy } = job.data;
    this.logger.log(
      `Generating category rank list: collegeCourse=${collegeCourseId}`,
    );
    try {
      await this.categoryRankListService.generateCategoryRankListForCollegeCourse(
        collegeCourseId,
        triggeredBy,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw new UnrecoverableError(error.message); // Skip retries immediately
      }
      throw error; // Retry transient DB/network errors
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error) {
    this.logger.error(
      `Category rank list job failed [id=${job?.id}, attempt=${job?.attemptsMade}]: ${error.message}`,
      error.stack,
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string) {
    this.logger.warn(`Category rank list job stalled [id=${jobId}]`);
  }
}
