import { AuditLogService } from '@/modules/audit-logs/audit-log.service';
import { RankListGenerationService } from '../services/rank-list-generation.service';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  ConflictException,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Job, UnrecoverableError } from 'bullmq';
import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { RankListGenerationJobData } from '@/modules/rank-lists/interfaces/rank-list.interface';

abstract class RankListProcessor extends WorkerHost {
  private readonly logger = new Logger(this.constructor.name);

  constructor(
    private readonly rankListService: RankListGenerationService,
    private readonly audit: AuditLogService,
  ) {
    super();
  }
  async process(job: Job<RankListGenerationJobData>) {
    const { collegeCourseId, triggeredBy } = job.data;
    this.logger.log(`Generating rank list: collegeCourse=${collegeCourseId}`);
    try {
      await job.updateProgress(10);
      const result = await this.rankListService.generateForCollegeCourse(
        collegeCourseId,
        triggeredBy,
      );
      await job.updateProgress(100).catch(() => undefined);
      return result;
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw new UnrecoverableError(error.message); // Skip retries immediately
      }
      throw error; // Retry transient DB/network errors
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<RankListGenerationJobData>) {
    return this.audit.workerAttempt('RankList', 'Generate rankings', job.data.triggeredBy, job.data.collegeCourseId, 'success');
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<RankListGenerationJobData> | undefined, error: Error) {
    if (job) void this.audit.workerAttempt('RankList', 'Generate rankings', job.data.triggeredBy, job.data.collegeCourseId, 'failed');
    this.logger.error(
      `Rank list job failed [id=${job?.id}, attempt=${job?.attemptsMade}]: ${error.message}`,
      error.stack,
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string) {
    this.logger.warn(`Rank list job stalled [id=${jobId}]`);
  }
}

@Processor(QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 })
export class GeneralRankListGenerationProcessor extends RankListProcessor {
  constructor(generation: RankListGenerationService, audit: AuditLogService) {
    super(generation, audit);
  }
}

// Drain jobs already waiting on the original category queue.
@Processor(QUEUE_NAMES.CATEGORY_RANK_LIST_GENERATION_QUEUE, { concurrency: 5 })
export class CategoryRankListGenerationProcessor extends RankListProcessor {
  constructor(generation: RankListGenerationService, audit: AuditLogService) {
    super(generation, audit);
  }
}
