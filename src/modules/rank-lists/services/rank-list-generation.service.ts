import {
  approveRankLists,
  readRankLists,
  generateRankLists,
} from './paired-rank-lists';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { RankListQueueProducer } from '@/modules/rank-lists/queues/rank-list.producer';
import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class RankListGenerationService {
  private readonly logger = new Logger(RankListGenerationService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly rankListQueueProducer: RankListQueueProducer,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepository: Repository<CollegeCourse>,
    @InjectRepository(GeneralRankListRun)
    private readonly rankListRunRepository: Repository<GeneralRankListRun>,
  ) {}

  async generateForCollegeCourse(
    collegeCourseId: string,
    triggeredBy: string | null = null,
    reason = 'initial',
  ) {
    return generateRankLists(
      this.dataSource,
      collegeCourseId,
      triggeredBy,
      reason,
    );
  }

  async getGenerationStatus(collegeCourseId: string) {
    const job =
      await this.rankListQueueProducer.getGenerationProgress(collegeCourseId);
    const runs = await this.rankListRunRepository.find({
      where: { collegeCourseId },
      order: { createdAt: 'DESC' },
      take: 10,
    });
    return { job, runs };
  }

  review(runId: string) {
    return this.dataSource.transaction('REPEATABLE READ', (manager) =>
      readRankLists(manager, runId),
    );
  }

  approve(collegeCourseId: string, runId: string, approvedBy: string) {
    return approveRankLists(
      this.dataSource,
      collegeCourseId,
      runId,
      approvedBy,
    );
  }

  async queueForCollegeCourses(
    triggeredBy: string | null,
    collegeCourseIds?: string[],
  ): Promise<number> {
    const targets = collegeCourseIds?.length
      ? collegeCourseIds
      : (
          await this.collegeCourseRepository.find({
            select: ['id'],
            where: { isActive: true },
          })
        ).map((c) => c.id);

    const queuedCount =
      await this.rankListQueueProducer.addToGeneralRankListQueue(
        targets,
        triggeredBy,
      );

    this.logger.log(
      `Queued rank list generation for ${queuedCount} college courses`,
    );
    return queuedCount;
  }

}
