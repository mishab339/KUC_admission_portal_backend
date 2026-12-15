import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CategoryRankRow } from '@/modules/rank-lists/interfaces/rank-list.interface';
import { RankListQueueProducer } from '@/modules/rank-lists/queues/rank-list.producer';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CategoryRankListService {
  private readonly logger = new Logger(CategoryRankListService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    private readonly rankListQueueProducer: RankListQueueProducer,
  ) {}

  async generateCategoryRankListForCollegeCourse(
    collegeCourseId: string,
    triggeredBy: string | null = null,
    reason = 'initial',
  ) {
    const categoryRankListRunId = uuidv4();
    let runInserted = false;
    try {
      return await this.dataSource.transaction(
        'READ COMMITTED',
        async (manager) => {
          try {
            const [lockedCourse] = await manager.query(
              `SELECT id FROM college_courses WHERE id = ? FOR UPDATE NOWAIT`,
              [collegeCourseId],
            );
            if (!lockedCourse) {
              throw new NotFoundException(
                `College course ${collegeCourseId} not found`,
              );
            }
          } catch (err: any) {
            if (err?.code === 'ER_LOCK_NOWAIT') {
              throw new ConflictException(
                `Category rank list already in progress for ${collegeCourseId}`,
              );
            }
            throw err;
          }

          const [activeRun] = await manager.query(
            `SELECT id FROM category_rank_list_runs WHERE college_course_id = ? AND status = 'running'`,
            [collegeCourseId],
          );

          if (activeRun) {
            throw new ConflictException(
              `Category rank list generation is already running for course ${collegeCourseId}.`,
            );
          }

          const completedRun = await manager.query(
            `SELECT id FROM category_rank_list_runs WHERE college_course_id = ? AND status = 'completed'`,
            [collegeCourseId],
          );

          if (completedRun.length > 0) {
            const ids = completedRun.map((run) => run.id);
            await manager.query(
              `UPDATE category_rank_list_runs SET status = 'superseded' WHERE id IN (${ids.map(() => '?').join(',')})`,
              ids,
            );
          }

          await manager.query(
            `INSERT INTO category_rank_list_runs (id, college_course_id, status, reason, started_at, triggered_by)
         VALUES (?, ?, 'running', ?, NOW(6), ?)`,
            [categoryRankListRunId, collegeCourseId, reason, triggeredBy],
          );

          runInserted = true;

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
          ar.category_id             AS reservationCategoryId,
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
          )  AS categoryRank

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
        JOIN reservation_categories rc
          ON rc.id = ar.category_id

       WHERE ao.college_course_id = ?  
         AND ao.is_active = 1 
         AND ai.status = 'computed' 
         AND ai.is_eligible = 1 
         AND a.is_locked = 0
         AND ar.category_id IS NOT NULL
         AND rc.code != 'GENERAL'
        `,
            [collegeCourseId],
          );

          if (rows.length === 0) {
            await manager.query(
              `UPDATE category_rank_list_runs SET status = 'completed', total_candidates = 0, completed_at = NOW(6) WHERE id = ?`,
              [categoryRankListRunId],
            );
            return { categoryRankListRunId, totalCandidates: 0 };
          }

          const CHUNK_SIZE = 500;

          for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
            const chunk = rows.slice(i, i + CHUNK_SIZE);
            const values: unknown[] = [];
            const placeholders = chunk
              .map((r) => {
                values.push(
                  categoryRankListRunId,
                  collegeCourseId,
                  r.reservationCategoryId,
                  r.applicationId,
                  r.categoryRank,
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
              `INSERT INTO category_rank_list (
               id, category_rank_list_run_id, college_course_id, reservation_category_id, application_id, category_rank,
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
        },
      );
    } catch (error: any) {
      if (
        !(error instanceof NotFoundException) &&
        !(error instanceof ConflictException)
      ) {
        this.logger.error(
          `Category rank list generation failed for collegeCourse=${collegeCourseId}: ${error?.message}`,
          error?.stack,
        );
        if (runInserted) {
          await this.dataSource
            .query(
              `INSERT INTO category_rank_list_runs (id, college_course_id, status, reason, error_message, started_at, triggered_by)
               VALUES (?, ?, 'failed', ?, ?, NOW(6), ?)
               ON DUPLICATE KEY UPDATE status = 'failed', error_message = VALUES(error_message)`,
              [
                categoryRankListRunId,
                collegeCourseId,
                reason,
                error?.message ?? 'Unknown error',
                triggeredBy,
              ],
            )
            .catch(() => undefined);
        }
      }
      throw error;
    }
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

    await this.rankListQueueProducer.addToCategoryRankListQueue(
      triggeredBy,
      targets,
    );

    this.logger.log(
      `Queued category rank list generation for ${targets.length} college courses`,
    );
    return targets.length;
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
      ON c.id = cre.category_id 
      WHERE cre.category_rank_list_run_id = ? 
      ORDER BY c.code ASC, cre.categoryRank ASC`,
      [categoryRankListRunId],
    );

    const grouped: Record<string, unknown[]> = {};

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
      `SELECT * FROM category_rank_list WHERE category_rank_list_run_id = ? AND category_id = ? ORDER BY rank_in_category ASC`,
      [categoryRankListRunId, categoryId],
    );
  }
}
