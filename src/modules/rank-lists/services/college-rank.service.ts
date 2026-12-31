import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { GeneralRankListRun } from '../entities/general-rank-list-run.entity';
import { CategoryRankListRun } from '../entities/category-rank-list-run.entity';
import { RankListRunStatus } from '../enums/rank-list-status.enum';
import { SectionRankService } from './section-rank.service';

@Injectable()
export class CollegeRankService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ranks: SectionRankService,
  ) {}

  entries(userId: string, collegeId: string, collegeCourseId: string, page: number, search: string) {
    if (!userId || !collegeId) throw new ForbiddenException('College account required');

    // Read the approval and the page together, even if a new list is approved during the request.
    return this.dataSource.transaction('REPEATABLE READ', async manager => {
      const assigned = await manager.existsBy(CollegeCourse, {
        id: collegeCourseId,
        college: { id: collegeId, userId, isActive: true },
        course: { courseType: CourseType.UG, isActive: true },
        isActive: true,
      });
      if (!assigned) throw new NotFoundException('Programme unavailable for this college');

      const runs = await manager.find(GeneralRankListRun, {
        where: { collegeCourseId, status: RankListRunStatus.COMPLETED },
        take: 2,
      });
      const run = runs[0];
      if (runs.length !== 1 || !run.approvedBy || run.totalCandidates == null ||
        !await manager.existsBy(CategoryRankListRun, {
          id: run.id,
          collegeCourseId,
          status: RankListRunStatus.COMPLETED,
          approvedBy: run.approvedBy,
          totalCandidates: run.totalCandidates,
        })) {
        return { approved: false, data: [], total: 0, totalPages: 0 };
      }

      const entries = await this.ranks.entries(collegeCourseId, page, search, run.id, manager);
      return { approved: true, approvedAt: run.completedAt, ...entries };
    });
  }
}
