import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

interface CategoryRankRow {
  applicationId: string;
  categoryId: string;
  preferenceNo: number;
  indexTotal: string;
  subjectMark: string;
  englishMark: string;
  dob: string;
  studentName: string;
  gender: string;
  rankInCategory: number;
}

@Injectable()
export class CategoryRankListService {
  private readonly logger = new Logger(CategoryRankListService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async generate(
    collegeCourseId: string,
    triggeredBy: string | null = null,
    reason = 'initial',
  ) {
    return this.dataSource.transaction(async (manager) => {
      await manager.query(
        `UPDATE category_rank_list_runs SET status = 'superseded' WHERE college_course_id = ? AND status = 'completed'`,
        [collegeCourseId],
      );

      await manager.query(
        `INSERT INTO category_rank_list_runs (id, college_course_id, status, reason, started_at, triggered_by)
         VALUES (UUID(), ?, 'running', ?, NOW(6), ?)`,
        [collegeCourseId, reason, triggeredBy],
      );

      const [{ id: categoryRankListRunId }] = await manager.query(
        `SELECT id FROM category_rank_list_runs WHERE college_course_id = ? AND status = 'running' ORDER BY created_at DESC LIMIT 1`,
        [collegeCourseId],
      );

      try {
        const rows: CategoryRankRow[] = await manager.query(
          `SELECT 
          ao.application_id          AS applicationId,
          ar.category_id             AS categoryId,
          ao.priority_number         AS preferenceNo,
          ai.total_index             AS indexTotal,
          ai.subject_mark            AS subjectMark,
          acs.english_mark           AS englishMark,
          ap.date_of_birth           AS dob,
          ap.full_name               AS studentName,
          ar.category_id             AS studentCategory,
          ap.gender                  AS gender,
          ar.is_pwbd                 AS pwdStatus,
          ap.is_keralite             AS keralite,
          RANK() OVER (
            PARTITION BY ar.category_id
            ORDER BY 
              ai.total_index DESC, 
              ai.subject_mark DESC, 
              acs.english_mark DESC, 
              ap.date_of_birth ASC, 
              ao.application_id ASC
          )  AS rankInCategory

        FROM applicant_options ao 
        JOIN applicant_indices ai 
          ON ai.applicant_option_id = ao.id 
        JOIN applications a 
          ON a.id = ao.application_id 
        JOIN applicant_academic acs 
          ON acs.application_id = a.id
        JOIN applicant_profile ap 
          ON ap.application_id = a.id
        JOIN applicant_reservation ar 
          ON ar.application_id = a.id

       WHERE ao.college_course_id = ?  
         AND ao.is_active = 1 
         AND ai.status = 'computed' 
         AND ai.is_eligible = 1 
         AND a.is_locked = 0
         AND ar.category_id IS NOT NULL
        `,
          [collegeCourseId],
        );

        if (rows.length === 0) {
          await manager.query(
            `UPDATE category_rank_list_runs SET status = 'completed', totalCandidates = 0, completedAt = NOW(6) WHERE id = ?`,
            [categoryRankListRunId],
          );
          return { categoryRankListRunId, totalCandidates: 0 };
        }
        console.log(
          rows.slice(0, 10),
          // .map((r) => ({
          //   applicationId: r.applicationId,
          //   categoryId: r.categoryId,
          //   rankInCategory: r.rankInCategory,
          //   preferenceNo: r.preferenceNo,
          //   indexTotal: r.indexTotal,
          // })),
        );
        const CHUNK_SIZE = 500;

        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          const chunk = rows.slice(i, i + CHUNK_SIZE);
          const values: unknown[] = [];
          const placeholders = chunk
            .map((r) => {
              values.push(
                categoryRankListRunId,
                collegeCourseId,
                r.categoryId,
                r.applicationId,
                r.rankInCategory,
                r.preferenceNo,
                r.indexTotal,
                r.subjectMark,
                r.englishMark,
                r.dob,
                r.studentName,
                r.gender,
              );

              return '(UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(6))';
            })
            .join(',');

          await manager.query(
            `INSERT INTO category_rank_list_entries (
               id, category_rank_list_run_id, college_course_id, category_id, application_id, rank_in_category,
               preference_no, index_total, subject_mark, english_mark, dob, student_name, gender, created_at
             ) VALUES ${placeholders}`,
            values,
          );
        }
        await manager.query(
          `UPDATE category_rank_list_runs SET status = 'completed', total_candidates = ?, completed_at = NOW(6) WHERE id = ?`,
          [rows.length, categoryRankListRunId],
        );
        return { categoryRankListRunId, totalCandidates: rows.length };
      } catch (error: any) {
        this.logger.error(
          `Category rank list generation failed for collegeCourse=${collegeCourseId}`,
          error?.stack,
        );
        await manager.query(
          `UPDATE category_rank_list_runs SET status = 'failed', errorMessage = ? WHERE id = ?`,
          [error?.message ?? 'Unknown error', categoryRankListRunId],
        );
        throw error;
      }
    });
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

  async getEntriesByCategory(
    categoryRankListRunId: string,
  ): Promise<Record<string, unknown[]>> {
    const rows = await this.dataSource.query(
      `SELECT 
      cre.*, 
      c.code AS categoryCode, 
      c.name AS categoryName 
      FROM category_rank_list_entries cre 
      INNER JOIN reservation_categories c 
      ON c.id = cre.category_id 
      WHERE cre.category_rank_list_run_id = ? 
      ORDER BY c.code ASC, cre.rank_in_category ASC`,
      [categoryRankListRunId],
    );

    console.log(rows.slice(0, 10));

    const grouped: Record<string, unknown[]> = {};

    for (const row of rows) {
      (grouped[row.categoryName] ??= []).push(row);
    }

    return grouped;
  }

  async getEntriesForCategory(
    categoryRankListRunId: string,
    categoryId: string,
  ) {
    return this.dataSource.query(
      `SELECT * FROM category_rank_list_entries WHERE category_rank_list_run_id = ? AND category_id = ? ORDERED BY rank_in_category ASC`,
      [categoryRankListRunId, categoryId],
    );
  }
}
