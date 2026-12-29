import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RankListGenerationService } from './rank-list-generation.service';

@Injectable()
export class CategoryRankListService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly generation: RankListGenerationService,
  ) {}

  generateCategoryRankList(
    triggeredBy: string | null,
    collegeCourseIds?: string[],
  ) {
    return this.generation.queueForCollegeCourses(
      triggeredBy,
      collegeCourseIds,
    );
  }

  async getLatestCompletedRun(collegeCourseId: string) {
    const [run] = await this.dataSource.query(
      `SELECT * FROM category_rank_list_runs WHERE college_course_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 1`,
      [collegeCourseId],
    );
    if (!run)
      throw new NotFoundException(
        `No completed category rank list run for college course ${collegeCourseId}`,
      );
    return run;
  }

  async getCategoryRankList(
    categoryRankListRunId: string,
  ): Promise<Record<string, unknown[]>> {
    const rows = await this.dataSource.query(
      `SELECT
      cre.*,
      c.code AS categoryCode,
      c.name AS categoryName
      FROM category_rank_list cre
      INNER JOIN reservation_categories c
      ON c.id = cre.reservation_category_id
      WHERE cre.category_rank_list_run_id = ?
      ORDER BY c.code ASC, cre.category_rank ASC`,
      [categoryRankListRunId],
    );

    const grouped: Record<string, unknown[]> = Object.create(null);

    for (const row of rows) {
      (grouped[row.categoryName] ??= []).push(row);
    }

    return grouped;
  }

  async getCategoryRankListByRunId(
    categoryRankListRunId: string,
    categoryId: string,
  ) {
    return this.dataSource.query(
      `SELECT * FROM category_rank_list WHERE category_rank_list_run_id = ? AND reservation_category_id = ? ORDER BY category_rank ASC`,
      [categoryRankListRunId, categoryId],
    );
  }
}
