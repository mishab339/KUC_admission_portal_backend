import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Raw row shape returned by the general-ranklist SQL below. Field names
 * are ADJUSTED to your real applicant_options / applicant_indices /
 * applications / college_course table+column names — check every
 * reference against your actual schema before running this.
 */
interface GeneralRankRow {
  applicationId: string;
  preferenceNo: number;
  indexTotal: string;
  subjectMark: string;
  englishMark: string;
  dob: string;
  studentName: string;
  studentCategory: string;
  gender: string;
  pwdStatus: number;
  keralite: number;
  //   bpl: number;
  //   communityCode: string | null;
  //   nominee: string | null;
  rankGeneral: number;
}

@Injectable()
export class RankListService {
  private readonly logger = new Logger(RankListService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async generateRankListForCollegeCourse(
    collegeCourseId: string,
    triggeredBy: string | null = null,
    reason = 'initial',
  ): Promise<{ rankListRunId: string; totalCandidate: number }> {
    return this.dataSource.transaction(async (manager) => {
      // 1. ACQUIRE LOCK: Prevent concurrent runs for this specific course
      // 'FOR UPDATE NOWAIT' immediately throws an error if another transaction is currently running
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

      // 2. CHECK STATUS: Ensure no active run exists in status 'running'
      const [activeRun] = await manager.query(
        `SELECT id FROM rank_list_runs WHERE college_course_id = ? AND status = 'running'`,
        [collegeCourseId],
      );

      if (activeRun) {
        throw new ConflictException(
          `Rank list generation is already actively running for course ${collegeCourseId}.`,
        );
      }

      // Supersede any prior completed run for this (collegeCourseId, roundNumber).
      await manager.query(
        `UPDATE rank_list_runs
         SET status = 'superseded'
         WHERE college_course_id = ? AND status = 'completed'`,
        [collegeCourseId],
      );

      //   // 2. Generate UUID in Node.js to eliminate SELECT LIMIT 1 race conditions
      const rankListRunId = uuidv4();
      await manager.query(
        `INSERT INTO rank_list_runs (id, college_course_id, status, started_at, triggered_by) VALUES (?, ?, 'running', NOW(6), ?)`,
        [rankListRunId, collegeCourseId, triggeredBy],
      );

      // const [{ id: rankListRunId }] = await manager.query(
      //   `SELECT id FROM rank_list_runs WHERE collegeCourseId = ? AND status = 'running' ORDER BY createdAt DESC LIMIT 1`,
      //   [collegeCourseId],
      // );

      try {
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
          ar.category_id             AS studentCategory,
          ap.gender                 AS gender,
          ar.is_pwbd                 AS pwdStatus,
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
            `UPDATE rank_list_runs SET status = 'completed', totalCandidates = 0, completedAt = NOW(6) WHERE id = ?`,
            [rankListRunId],
          );
          return { rankListRunId, totalCandidate: 0 };
        }

        // Bulk insert in chunks to stay well under MySQL's max_allowed_packet /
        // placeholder-count limits on very large candidate pools.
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
                r.studentCategory, // 11
                r.gender, // 12
                r.pwdStatus, // 13
                r.keralite, // 14
              );
              return '(UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(6))';
            })
            .join(',');

          await manager.query(
            `INSERT INTO general_rank_list_entries ( 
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
              student_category,
              gender, 
              pwd_status, 
              keralite, 
              created_at
            ) VALUES ${placeholder}`,
            values,
          );
        }

        // ---- Community ranklist ------------------------------------------
        // Sub-ranking of the same pool, scoped to candidates whose claimed
        // community matches the college's own community affiliation
        // (prospectus clause 2.2 — Aided-college community quota).
        // ADJUST: `college.communityCode` join below assumes CollegeCourse ->
        // College exposes a community code comparable to applications.communityCode;
        // align this with your actual CollegeCategory/CollegeCommunityCategory model.

        // await manager.query(
        //       `
        //       INSERT INTO community_rank_list_entries (id, rankListEntryId, collegeCourseId, communityCode, rankCommunity, createdAt)
        //       SELECT
        //         UUID(),
        //         rle.id,
        //         rle.collegeCourseId,
        //         a.communityCode,
        //         RANK() OVER (
        //           ORDER BY rle.indexTotal DESC, rle.subjectMark DESC, rle.englishMark DESC, rle.dob ASC, rle.applicationId ASC
        //         ),
        //         NOW(6)
        //         FROM rank_list_entries rle
        //         JOIN applications a ON a.id = rle.applicationId
        //         JOIN college_course cc ON cc.id = rle.collegeCourseId
        //         JOIN colleges c ON c.id = cc.collegeId
        //        WHERE rle.rankListRunId = ?
        //          AND a.communityCode IS NOT NULL
        //          AND a.communityCode = c.communityCode
        //       `, // ADJUST table/column names to your real College/CollegeCourse/Application schema
        //       [rankListRunId],
        //     );
        // 5. Mark run as completed
        await manager.query(
          `UPDATE rank_list_runs SET status = 'completed', total_candidates = ?, completed_at = NOW(6) WHERE id = ?`,
          [rows.length, rankListRunId],
        );
        return { rankListRunId, totalCandidate: rows.length };
      } catch (error: any) {
        this.logger.error(
          `Rank list generation failed for collegeCourse=${collegeCourseId}`,
          error?.stack,
        );
        await manager.query(
          `UPDATE rank_list_runs SET status = 'failed', error_message = ? WHERE id = ?`,
          [error?.message ?? 'Unknown error', rankListRunId],
        );
        throw error;
      }
    });
  }
  async getLatestCompletedRun(collegeCourseId: string) {
    const [run] = await this.dataSource.query(
      `SELECT * FROM rank_list_runs WHERE college_course_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 1`,
      [collegeCourseId],
    );

    if (!run) {
      throw new NotFoundException(
        `No completed rank list run for college course ${collegeCourseId}`,
      );
    }
    return run;
  }

  async getGeneralEntries(rankListRunId: string) {
    return this.dataSource.query(
      `SELECT * FROM general_rank_list_entries WHERE rank_list_run_id = ? ORDER BY rank_general ASC`,
      [rankListRunId],
    );
  }

  async getCommunityEntries(rankListRunId: string) {
    return this.dataSource.query(
      `SELECT cre.*, rle.studentName, rle.dob,rle.subjectMark, rle.englishMark, rle.indexTotal,
              rle.gender, rle.pwdStatus, rle.keralite, rle.bpl, rle.isExists, rle.isAllotted,
              rle.preferenceNo, rle.rankGeneral, rle.applicationId 
               FROM community_rank_list cre 
               JOIN general_rank_list_entries rle 
                 ON rle.id = cre.rankListEntryId 
              WHERE rle.rankListRunId = ? 
              ORDER BY 
                cre.communityCode ASC, 
                cre.rankCommunity ASC `,
      [rankListRunId],
    );
  }
}
