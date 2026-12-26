import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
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
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const review = await readRankLists(manager, runId);
      const labels: {
        applicationId: string;
        applicationNumber: string;
        categoryCode: string | null;
      }[] = await manager.query(
        `SELECT entry.application_id AS applicationId,
                application.application_no AS applicationNumber,
                category.code AS categoryCode
           FROM general_rank_list entry
           JOIN applications application ON application.id = entry.application_id
           LEFT JOIN reservation_categories category ON category.id = entry.reservation_category_id
          WHERE entry.rank_list_run_id = ?`,
        [runId],
      );
      const byApplication = new Map(labels.map((label) => [label.applicationId, label]));
      return {
        ...review,
        general: review.general.map((entry) => ({
          ...entry,
          ...byApplication.get(entry.applicationId),
        })),
      };
    });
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
    await this.dataSource.transaction(requireOpenAdmissions);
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
