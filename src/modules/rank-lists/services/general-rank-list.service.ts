import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GenerateRankListDto } from '@/modules/rank-lists/dto/generat-category-rank-list.dto';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { RankListRunStatus } from '@/modules/rank-lists/enums/rank-list-status.enum';
import { GeneralRankRow } from '@/modules/rank-lists/interfaces/rank-list.interface';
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

/**
 * Raw row shape returned by the general-ranklist SQL below. Field names
 * are ADJUSTED to your real applicant_options / applicant_indices /
 * applications / college_course table+column names — check every
 * reference against your actual schema before running this.
 */

@Injectable()
export class GeneralRankListService {
  private readonly logger = new Logger(GeneralRankListService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly rankListQueueProducer: RankListQueueProducer,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    @InjectRepository(GeneralRankListRun)
    private readonly rankListRunRepo: Repository<GeneralRankListRun>,
    @InjectRepository(GeneralRankList)
    private readonly generalRankListRepo: Repository<GeneralRankList>,
  ) {}

  async generateGeneralRankListForCollegeCourse(
    collegeCourseId: string,
    triggeredBy: string | null = null,
    reason = 'initial',
  ): Promise<{ rankListRunId: string; totalCandidate: number }> {
    const rankListRunId = uuidv4();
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
                  `Rank list already in progress for ${collegeCourseId}`,
                );
              }
              throw err;
            }

            const [activeRun] = await manager.query(
              `SELECT id FROM general_rank_list_runs WHERE college_course_id = ? AND status = 'running'`,
              [collegeCourseId],
            );

            if (activeRun) {
              throw new ConflictException(
                `Rank list generation is already actively running for course ${collegeCourseId}.`,
              );
            }

            // 3. Supersede by Primary Key (avoids gap locks even if there are 0 completed runs)
            const completedRuns: { id: string }[] = await manager.query(
              `SELECT id FROM general_rank_list_runs WHERE college_course_id = ? AND status = 'completed'`,
              [collegeCourseId],
            );

            // // Supersede any prior completed run for this (collegeCourseId, roundNumber).
            // await manager.query(
            //   `UPDATE rank_list_runs
            //  SET status = 'superseded'
            //  WHERE college_course_id = ? AND status = 'completed'`,
            //   [collegeCourseId],
            // );
            if (completedRuns.length > 0) {
              const ids = completedRuns.map((r) => r.id);
              await manager.query(
                `UPDATE general_rank_list_runs SET status = 'superseded' WHERE id IN (${ids.map(() => '?').join(',')})`,
                ids,
              );
            }

            await manager.query(
              `INSERT INTO general_rank_list_runs (id, college_course_id, status, reason, started_at, triggered_by)
            VALUES (?, ?, 'running', ?, NOW(6), ?)`,
              [rankListRunId, collegeCourseId, reason, triggeredBy],
            );

            runInserted = true;

            // ---- General ranklist ----------------------------------------------
            // Tie-break per prospectus clause 7.3: index DESC, subject mark DESC,
            // English mark DESC, DOB ASC (older = earlier date = smaller value).
            // applicationId ASC appended as a final deterministic tiebreaker so
            // the ordering is 100% reproducible even on a true multi-field tie.

            // 3. Fetch candidates for single collegeCourseId
            const rows: GeneralRankRow[] = await manager.query(
              `SELECT 
            ao.application_id          AS applicationId,
            ao.priority_number         AS preferenceNo,
            ai.total_index             AS indexTotal,
            ai.subject_mark            AS subjectMark,
            acs.english_mark           AS englishMark,
            ap.date_of_birth             AS dob,
            ap.full_name               AS studentName,
            ar.category_id             AS reservationCategoryId,
            ap.gender                 AS gender,
            ar.is_pwbd                 AS pwdStatus,
            ar.is_ews                  AS ewsStatus,
            ap.is_keralite             AS keralite,
            RANK() OVER (
              ORDER BY 
                ai.total_index DESC, 
                ai.subject_mark DESC, 
                acs.english_mark DESC, 
                ap.date_of_birth ASC, 
                ao.application_id ASC
            )  AS rankGeneral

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
          `,
              [collegeCourseId],
            );

            if (rows.length === 0) {
              await manager.query(
                `UPDATE general_rank_list_runs SET status = 'completed', total_candidates = 0, completed_at = NOW(6) WHERE id = ?`,
                [rankListRunId],
              );
              return { rankListRunId, totalCandidate: 0 };
            }

            const CHUNK_SIZE = 500;

            for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
              const chunk = rows.slice(i, i + CHUNK_SIZE);
              const values: unknown[] = [];
              const placeholder = chunk
                .map((r) => {
                  values.push(
                    rankListRunId, // 1
                    collegeCourseId, // 2
                    r.applicationId, // 3
                    r.rankGeneral, // 4
                    r.preferenceNo, // 5
                    r.indexTotal, // 6
                    r.subjectMark, // 7
                    r.englishMark, // 8  <-- NOW INCLUDED!
                    r.dob, // 9
                    r.studentName, // 10
                    r.reservationCategoryId, // 11
                    r.gender, // 12
                    r.pwdStatus, // 13
                    r.ewsStatus,
                    r.keralite, // 14
                  );
                  return '(UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(6))';
                })
                .join(',');

              await manager.query(
                `INSERT INTO general_rank_list ( 
                id, 
                rank_list_run_id, 
                college_course_id, 
                application_id, 
                rank_general, 
                preference_no,
                index_total, 
                subject_mark, 
                english_mark, 
                dob, 
                student_name, 
                reservation_category_id,
                gender, 
                pwd_status, 
                ews_status,
                keralite, 
                created_at
              ) VALUES ${placeholder}`,
                values,
              );
            }

            console.log(rows.length)

            await manager.query(
              `UPDATE general_rank_list_runs SET status = 'completed', total_candidates = ?, completed_at = NOW(6) WHERE id = ?`,
              [rows.length, rankListRunId],
            );

            console.log(rows.length)
            
            return { rankListRunId, totalCandidate: rows.length };
          },
        );
    } catch (error: any) {
      if (
        !(error instanceof NotFoundException) &&
        !(error instanceof ConflictException)
      ) {
        this.logger.error(
          `Rank list generation failed for collegeCourse=${collegeCourseId}: ${error?.message}`,
          error?.stack,
        );

        // await this.dataSource.query(
        //   `UPDATE rank_list_runs SET status = 'failed', error_message = ? WHERE id = ?`,
        //   [error?.message ?? 'Unknown error', rankListRunId],
        // );
        if (runInserted) {
          await this.dataSource
            .query(
              `INSERT INTO general_rank_list_runs (id, college_course_id, status, reason, error_message, started_at, triggered_by)
               VALUES (?, ?, 'failed', ?, ?, NOW(6), ?)
               ON DUPLICATE KEY UPDATE status = 'failed', error_message = VALUES(error_message)`,
              [
                rankListRunId,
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

  // Inject the repository in your constructor:
  // constructor(
  //   @InjectRepository(RankListRun)
  //   private readonly rankListRunRepo: Repository<RankListRun>,
  // ) {}

  async getLatestCompletedRun(
    collegeCourseId: string,
  ): Promise<GeneralRankListRun> {
    const run = await this.rankListRunRepo.findOne({
      where: {
        collegeCourseId,
        status: RankListRunStatus.COMPLETED,
      },
      order: {
        completedAt: 'DESC',
      },
    });

    if (!run) {
      throw new NotFoundException(
        `No completed rank list run for college course ${collegeCourseId}`,
      );
    }

    return run;
  }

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

    await this.rankListQueueProducer.addToGeneralRankListQueue(
      targets,
      triggeredBy,
    );

    this.logger.log(
      `Queued rank list generation for ${targets.length} college courses`,
    );
    return targets.length;
  }

  async getGeneralRankListForRun(rankListRunId: string): Promise<GeneralRankList[]> {
    const rankList = await this.generalRankListRepo.find({
      where: { rankListRunId },
      order: { rankGeneral: 'ASC' },
    });

    if (rankList.length === 0) {
      return [];
    }

    return rankList;
  }
}
