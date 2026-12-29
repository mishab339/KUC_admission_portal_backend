import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  approveRankLists,
  readRankLists,
  generateRankLists,
} from './paired-rank-lists';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { RankListQueueProducer } from '@/modules/rank-lists/queues/rank-list.producer';
import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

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

  async queueOverview(page: number) {
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000)
      throw new BadRequestException('Invalid page');
    const summary = await this.rankListQueueProducer.overview(page);
    if (!summary.failures.length) return summary;
    const offerings = await this.collegeCourseRepository.find({
      where: { id: In(summary.failures.map(item => item.collegeCourseId)) },
      relations: { college: true, course: true },
      select: {
        id: true, category: true, collegeId: true, isActive: true,
        college: { collegeName: true, isActive: true },
        course: { courseName: true, isActive: true },
      },
    });
    return {
      ...summary,
      failures: summary.failures.map(item => {
        const record = offerings.find(offering => offering.id === item.collegeCourseId);
        return {
          ...item,
          collegeId: record?.collegeId,
          label: record ? [record.college?.collegeName, record.course?.courseName, record.category].join(' / ') : item.collegeCourseId,
          active: !!(record?.isActive && record.college?.isActive && record.course?.isActive),
        };
      }),
    };
  }

  async requireIdleQueue(collegeCourseId: string) {
    const job = await this.rankListQueueProducer.getGenerationProgress(collegeCourseId);
    if (job?.busy) throw new ConflictException('Rank generation is already queued or running');
  }

  async getGenerationStatus(collegeCourseId: string) {
    const job =
      await this.rankListQueueProducer.getGenerationProgress(collegeCourseId);
    const runs = await this.rankListRunRepository.find({
      where: { collegeCourseId },
      order: { createdAt: 'DESC', id: 'DESC' },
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

  async approve(collegeCourseId: string, runId: string, approvedBy: string) {
    await this.requireIdleQueue(collegeCourseId);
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
    failedOnly = false,
  ): Promise<number> {
    await this.dataSource.transaction(requireOpenAdmissions);
    if (collegeCourseIds !== undefined && !collegeCourseIds?.length)
      throw new BadRequestException('Select at least one college course');
    const offerings = await this.collegeCourseRepository.find({
      select: { id: true },
      where: {
        ...(collegeCourseIds ? { id: In(collegeCourseIds) } : {}),
        isActive: true, college: { isActive: true }, course: { isActive: true },
      },
    });
    const targets = offerings.map(item => item.id);
    if (collegeCourseIds && targets.length !== new Set(collegeCourseIds).size)
      throw new BadRequestException('Select active college courses');
    const queuedCount =
      await this.rankListQueueProducer.addToGeneralRankListQueue(
        targets,
        triggeredBy,
        failedOnly,
      );

    this.logger.log(
      `Queued rank list generation for ${queuedCount} college courses`,
    );
    return queuedCount;
  }

}
