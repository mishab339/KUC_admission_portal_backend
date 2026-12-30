import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { UpdateAllotmentDto } from '../dto/update-allotment.dto';
import { CreateAllotmentDto } from '../dto/create-allotment.dto';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import { SeatVacancyService } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '../entities/allotment-round.entity';
import {
  Allotment,
  AllotmentQuotaType,
  AllotmentStatus,
} from '../entities/allotment.gemini.entity';
import { AllotmentEngineService } from './allotment-engine.gemini.service';
import { AllotmentExecutionResult } from '../interfaces/allotment-execution-result.interface';
import { AllotmentAnalysis } from '../interfaces/allotment-analysis.interfaces';
import {
  AllotmentQueryResult,
  AllotmentResetResult,
  AllotmentStatsResult,
  ComparisonResult,
  PreparationStatus,
} from '../interfaces/allotment.interface';
import { AllotmentClaudeEngineService } from '@/modules/allotment/services/allotment-engine.claude.service';

const n = (v: unknown) => Number(v ?? 0);

@Injectable()
export class AllotmentClaudeService {
  private readonly logger = new Logger(AllotmentClaudeService.name);

  async publishedResults(page: number, search: string) {
    if (!Number.isInteger(page) || page < 1 || page > 1000000 ||
        typeof search !== 'string' || search.length > 120) {
      throw new BadRequestException('Invalid published result filters');
    }
    const results = this.allotmentRepo.createQueryBuilder('seat')
      .innerJoin('seat.round', 'allocationRound')
      .innerJoin('seat.application', 'application')
      .innerJoin('seat.collegeCourse', 'offering')
      .innerJoin('offering.college', 'college')
      .innerJoin('offering.course', 'course')
      .where('seat.isTrial = false AND allocationRound.roundType <> :trial', { trial: RoundType.TRIAL })
      .andWhere('allocationRound.status IN (:...published)', {
        published: [RoundStatus.ALLOTMENT_PUBLISHED, RoundStatus.REPORTING_OPEN,
          RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
      })
      .andWhere("application.applicationType IN ('0','UG')")
      .andWhere('course.courseType = :ug', { ug: CourseType.UG });
    if (search.trim()) {
      results.andWhere(
        '(application.applicationNumber LIKE :term OR college.collegeName LIKE :term OR course.courseName LIKE :term)',
        { term: '%' + search.trim() + '%' },
      );
    }
    const total = await results.getCount();
    const items = await results
      .select('allocationRound.roundNumber', 'roundNumber')
      .addSelect('application.applicationNumber', 'applicationNumber')
      .addSelect('college.collegeName', 'college')
      .addSelect('course.courseName', 'course')
      .addSelect('seat.generalRank', 'generalRank')
      .orderBy('allocationRound.roundNumber', 'DESC')
      .addOrderBy('college.collegeName', 'ASC')
      .addOrderBy('course.courseName', 'ASC')
      .addOrderBy('seat.generalRank', 'ASC')
      .addOrderBy('seat.id', 'ASC')
      .offset((page - 1) * 10).limit(10).getRawMany();
    return { items, total };
  }

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AllotmentRound)
    private readonly roundRepo: Repository<AllotmentRound>,
    @InjectRepository(Allotment)
    private readonly allotmentRepo: Repository<Allotment>,
    // private readonly allotmentEngineService: AllotmentEngineService,
    private readonly allotmentEngineService: AllotmentClaudeEngineService,
    private readonly seatVacancyService: SeatVacancyService,
    private readonly categoryRankListService: CategoryRankListService,
  ) {}

  /**
   * Runs one round end to end: prepares the vacancy of the round, then runs the allotment.
   *
   * Vacancy is always rebuilt at the start of a run (forceRegenerate), so a run can be repeated
   * after a failure and never uses stale counters. This works from UPCOMING (first run) and from
   * VACANCY_PREPARED (vacancy prepared earlier, or a previous run failed).
   *
   * A MySQL named lock (own connection) allows only one run per round across all app instances,
   * and gives a fast 409 instead of making the second caller wait. The vacancy preparation and the
   * engine each lock the round row in their own transaction, which protects against reset or
   * prepare running at the same time.
   */
  async executeAllotment(
    roundId: string,
    academicYear: string,
    userId: string,
  ): Promise<AllotmentExecutionResult> {
    const lockName = `allotment:${roundId}`;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      const [{ got }] = await queryRunner.query(
        'SELECT GET_LOCK(?, 0) AS got',
        [lockName],
      );

      if (Number(got) !== 1) {
        throw new ConflictException(
          'An allotment run for this round is already in progress',
        );
      }

      try {
        return await this.executeLocked(roundId, academicYear, userId);
      } finally {
        await queryRunner.query('SELECT RELEASE_LOCK(?)', [lockName]);
      }
    } finally {
      await queryRunner.release();
    }
  }

  private async executeLocked(
    roundId: string,
    academicYear: string,
    userId: string,
  ): Promise<AllotmentExecutionResult> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round)
      throw new NotFoundException(`Allotment round ${roundId} not found`);

    if (
      round.status === RoundStatus.ALLOTMENT_PUBLISHED ||
      round.status === RoundStatus.COMPLETED
    ) {
      throw new ConflictException(
        `Round ${round.roundNumber} is already ${round.status}. Cannot re-execute allotment.`,
      );
    }

    const runnable = [RoundStatus.UPCOMING, RoundStatus.VACANCY_PREPARED];

    if (!runnable.includes(round.status)) {
      throw new BadRequestException(
        `Round ${round.roundNumber} is in status ${round.status}; allotment can run only from ${runnable.join(' or ')}.`,
      );
    }

    this.logger.log(
      `Starting allotment for round ${round.roundNumber} (${round.roundType})`,
    );

    // Step 1: vacancy of this round (production rounds; trial rounds read the seat matrix directly).
    if (round.roundType !== RoundType.TRIAL && round.roundType !== RoundType.SPOT_ADMISSION) {
      try {
        await this.seatVacancyService.prepareVacanciesForRound(
          roundId,
          userId,
          academicYear,
          {
            forceRegenerate: true,
          },
        );
        this.logger.log('Vacancies prepared');
      } catch (error) {
        this.logger.error(`Vacancy preparation failed: ${error}`);
        throw this.wrap('Failed to prepare vacancies', error);
      }
    }

    try {
      await this.validateCategoryRankLists();
    } catch (error) {
      this.logger.warn(`Category rank list validation: ${error}`);
    }

    // Step 2: the allotment itself (its own transaction; nothing is written if it fails).
    let engineResult: {
      totalAllotted: number;
      generalPhase: number;
      categoryPhase: number;
    };

    try {
      engineResult = await this.allotmentEngineService.executeAllotment(
        roundId,
        academicYear,
      );
    } catch (error) {
      this.logger.error(`Allotment engine failed: ${error}`);
      throw this.wrap('Allotment execution failed', error);
    }

    // Report the real status instead of assuming it.
    const after = await this.roundRepo.findOne({ where: { id: roundId } });

    return {
      roundId,
      roundNumber: round.roundNumber,
      totalAllotted: engineResult.totalAllotted,
      generalPhase: engineResult.generalPhase,
      categoryPhase: engineResult.categoryPhase,
      status: after?.status ?? round.status,
      executedAt: new Date(),
    };
  }

  /** Keeps HTTP errors (404/409/400 from lower layers) intact instead of turning everything into 400. */
  private wrap(prefix: string, error: unknown): HttpException {
    if (error instanceof HttpException) return error;
    return new BadRequestException(
      `${prefix}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  /**
   * Analysis of a round. Phase split is by the quota of the seat that was used
   * (OPEN_MERIT vs reserved), not by joining rank lists: a reserved candidate is on both
   * lists, so the old join classified almost everybody as GENERAL.
   */
  async getAllotmentAnalysis(roundId: string): Promise<AllotmentAnalysis> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) throw new NotFoundException(`Round ${roundId} not found`);

    const isTrial = round.roundType === RoundType.TRIAL;

    const rowsByTrial = await this.dataSource.query(
      `SELECT is_trial, COUNT(*) AS total FROM allotments WHERE round_id = ? GROUP BY is_trial`,
      [roundId],
    );

    let trialRecords = 0;
    let productionRecords = 0;

    for (const row of rowsByTrial) {
      if (Number(row.is_trial)) trialRecords = n(row.total);
      else productionRecords = n(row.total);
    }

    // New allotments of this round only (kept holds and relieved rows are not "allotted" here).
    const phaseRows = await this.dataSource.query(
      `SELECT CASE WHEN allotted_quota = ? THEN 'GENERAL' ELSE 'CATEGORY' END AS phase, COUNT(*) AS total
         FROM allotments
        WHERE round_id = ? AND is_trial = ? AND status = ?
        GROUP BY phase`,
      [
        AllotmentQuotaType.OPEN_MERIT,
        roundId,
        isTrial,
        AllotmentStatus.ALLOTTED,
      ],
    );

    let generalPhaseAllotted = 0;
    let categoryPhaseAllotted = 0;

    for (const raw of phaseRows) {
      if (raw.phase === 'GENERAL') generalPhaseAllotted = n(raw.total);
      else categoryPhaseAllotted = n(raw.total);
    }
    const totalAllotted = generalPhaseAllotted + categoryPhaseAllotted;

    // Candidates on the general rank list with no seat in this round (and not already admitted).
    const [{ cnt: unallocated }] = await this.dataSource.query(
      `SELECT COUNT(DISTINCT grl.application_id) AS cnt
         FROM general_rank_list grl
         JOIN general_rank_list_runs approved ON approved.id=grl.rank_list_run_id AND approved.status='completed' AND approved.approved_by IS NOT NULL
        WHERE NOT EXISTS (SELECT 1 FROM allotments a
                           WHERE a.application_id = grl.application_id AND a.round_id = ?
                             AND a.is_trial = ? AND a.status IN (?, ?))
          AND NOT EXISTS (SELECT 1 FROM allotments p
                           WHERE p.application_id = grl.application_id AND p.is_trial = false AND p.status = ?)`,
      [
        roundId,
        isTrial,
        AllotmentStatus.ALLOTTED,
        AllotmentStatus.TEMPORARY_ADMITTED,
        AllotmentStatus.PERMANENT_ADMITTED,
      ],
    );

    let comparisonWithTrial: AllotmentAnalysis['comparisonWithTrial'];

    if (!isTrial) {
      const trialRound = await this.roundRepo.findOne({
        where: { roundNumber: round.roundNumber, roundType: RoundType.TRIAL },
      });

      if (trialRound) {
        const [t] = await this.dataSource.query(
          `SELECT COUNT(*) AS total FROM allotments WHERE round_id = ? AND is_trial = true AND status = ?`,
          [trialRound.id, AllotmentStatus.ALLOTTED],
        );

        const trialTotal = n(t.total);

        comparisonWithTrial = {
          trialTotal,
          productionTotal: totalAllotted,
          difference: totalAllotted - trialTotal,
        };
      }
    }

    return {
      roundId,
      roundNumber: round.roundNumber,
      roundType: round.roundType,
      status: round.status,
      totalAllotted,
      generalPhaseAllotted,
      categoryPhaseAllotted,
      trialRecords,
      productionRecords,
      unallocatedCandidates: n(unallocated),
      comparisonWithTrial,
    };
  }

  resultFilters(roundId: string) {
    return this.allotmentRepo.createQueryBuilder('seat')
      .innerJoin('seat.collegeCourse', 'offering')
      .innerJoin('offering.course', 'course')
      .select('course.id', 'courseId')
      .addSelect('course.courseName', 'courseName')
      .addSelect('seat.allottedQuota', 'quota')
      .distinct(true)
      .where('seat.roundId = :roundId', { roundId })
      .orderBy('course.courseName', 'ASC')
      .getRawMany();
  }

  async getAllotments(
    roundId: string,
    filters?: {
      isTrial?: boolean;
      status?: AllotmentStatus;
      collegeCourseId?: string;
      courseId?: string;
      quota?: AllotmentQuotaType;
      limit?: number;
      offset?: number;
    },
  ): Promise<AllotmentQueryResult> {
    const roundExists = await this.roundRepo.findOne({
      where: { id: roundId },
    });
    if (!roundExists) throw new NotFoundException(`Round ${roundId} not found`);

    let query = this.allotmentRepo
      .createQueryBuilder('a')
      .where('a.roundId = :roundId', { roundId });

    if (filters?.isTrial !== undefined)
      query = query.andWhere('a.isTrial = :isTrial', {
        isTrial: filters.isTrial,
      });

    if (filters?.status)
      query = query.andWhere('a.status = :status', { status: filters.status });

    if (filters?.collegeCourseId) {
      query = query.andWhere('a.collegeCourseId = :collegeCourseId', {
        collegeCourseId: filters.collegeCourseId,
      });
    }

    query.leftJoinAndSelect('a.collegeCourse', 'cc');
    if (filters?.courseId)
      query.andWhere('cc.courseId = :courseId', { courseId: filters.courseId });
    if (filters?.quota)
      query.andWhere('a.allottedQuota = :quota', { quota: filters.quota });

    const total = await query.getCount();
    const limit = Math.min(filters?.limit || 50, 1000);
    const offset = filters?.offset || 0;

    const data = await query
      .leftJoinAndSelect('a.application', 'app')
      .leftJoin('app.applicantProfile', 'profile')
      .addSelect(['profile.id', 'profile.fullName', 'profile.gender', 'profile.mobileNumber'])
      .leftJoin('cc.course', 'course')
      .addSelect(['course.id', 'course.courseName'])
      .leftJoin('cc.college', 'college')
      .addSelect(['college.id', 'college.collegeName'])
      .leftJoinAndSelect('a.round', 'round')
      .orderBy('a.createdAt', 'DESC')
      .addOrderBy('a.id', 'ASC')
      .skip(offset)
      .take(limit)
      .getMany();

    return { total, limit, offset, data };
  }

  async getCandidateAllotment(
    roundId: string,
    applicationId: string,
  ): Promise<Allotment> {
    const allotment = await this.allotmentRepo.findOne({
      where: { roundId, applicationId },
      relations: ['application', 'collegeCourse', 'round', 'applicantOption'],
    });
    if (!allotment) {
      throw new NotFoundException(
        `No allotment found for application ${applicationId} in round ${roundId}`,
      );
    }
    return allotment;
  }

  /**
   * Trial vs production for a round number, compared per student:
   *   improvements = got a seat in production but not in trial, or a better preference
   *   regressions  = had a seat in trial but not in production, or a worse preference
   * The old query only counted students missing from the other round, so a student moving
   * from option 5 to option 1 was invisible. The production round is the non-trial round of
   * that number (not only FIRST_ALLOTMENT), so this works for round 2, 3, ... too.
   */
  async compareTrialAndProduction(
    roundNumber: number,
  ): Promise<ComparisonResult> {
    const trialRound = await this.roundRepo.findOne({
      where: { roundNumber, roundType: RoundType.TRIAL },
    });
    const productionRound = await this.roundRepo
      .createQueryBuilder('r')
      .where('r.roundNumber = :roundNumber', { roundNumber })
      .andWhere('r.roundType != :trial', { trial: RoundType.TRIAL })
      .getOne();

    if (!trialRound || !productionRound) {
      throw new NotFoundException(
        `Trial or production round for round number ${roundNumber} not found`,
      );
    }

    const [s] = await this.dataSource.query(
      `SELECT
         SUM(t.id IS NOT NULL) AS trial_total,
         SUM(p.id IS NOT NULL) AS production_total,
         SUM(t.id IS NULL AND p.id IS NOT NULL) AS gained,
         SUM(t.id IS NOT NULL AND p.id IS NULL) AS lost,
         SUM(t.id IS NOT NULL AND p.id IS NOT NULL AND t.college_course_id <> p.college_course_id
             AND p.allotted_preference_number < t.allotted_preference_number) AS better,
         SUM(t.id IS NOT NULL AND p.id IS NOT NULL AND t.college_course_id <> p.college_course_id
             AND p.allotted_preference_number > t.allotted_preference_number) AS worse
       FROM (SELECT DISTINCT application_id FROM allotments WHERE round_id IN (?, ?) AND status = ?) ids
       LEFT JOIN allotments t ON t.application_id = ids.application_id AND t.round_id = ? AND t.is_trial = true AND t.status = ?
       LEFT JOIN allotments p ON p.application_id = ids.application_id AND p.round_id = ? AND p.is_trial = false AND p.status = ?`,
      [
        trialRound.id,
        productionRound.id,
        AllotmentStatus.ALLOTTED,
        trialRound.id,
        AllotmentStatus.ALLOTTED,
        productionRound.id,
        AllotmentStatus.ALLOTTED,
      ],
    );

    return {
      trialRound,
      productionRound,
      trialTotal: n(s.trial_total),
      productionTotal: n(s.production_total),
      improvements: n(s.gained) + n(s.better),
      regressions: n(s.lost) + n(s.worse),
    };
  }

  async prepareAllotmentData(
    roundId: string,
    academicYear: string,
    userId: string,
  ): Promise<PreparationStatus> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) throw new NotFoundException(`Round ${roundId} not found`);

    const status: PreparationStatus = {
      vacanciesReady: true,
      ranklistsReady: true,
    };

    if (round.roundType !== RoundType.TRIAL) {
      try {
        await this.seatVacancyService.prepareVacanciesForRound(
          roundId,
          userId,
          academicYear,
          { forceRegenerate: true },
        );
      } catch (error) {
        this.logger.error(`Failed to prepare vacancies: ${error}`);
        status.vacanciesReady = false;
        status.vacancyError =
          error instanceof Error ? error.message : String(error);
      }
    }

    // try {
    //   const count =
    //     await this.categoryRankListService.generateCategoryRankList(userId);
    //   this.logger.log(`Generated ranklists for ${count} college courses`);
    // } catch (error) {
    //   this.logger.error(`Failed to generate category ranklists: ${error}`);
    //   status.ranklistsReady = false;
    //   status.ranklistError =
    //     error instanceof Error ? error.message : String(error);
    // }
    return status;
  }

  /**
   * Reset a round back to before vacancy preparation, so it can be prepared and run again.
   *
   * A production run changes SeatVacancy (the engine writes the new counters), so the round's
   * vacancy rows are deleted too and must be prepared again through the prepare API. In one
   * transaction:
   *   - refuse if reporting has started (status outside the allowed list) or anyone is PERMANENT_ADMITTED
   *   - give relieved holds of the previous round back (TEMPORARY_ADMITTED)
   *   - delete this round's allotments and its vacancy rows
   *   - set the round back to UPCOMING
   */
  async resetAllotment(roundId: string): Promise<AllotmentResetResult> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const round = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!round) throw new NotFoundException('Allotment round not found');
      const isTrial = round.roundType === RoundType.TRIAL;
      const resettable = [
        RoundStatus.UPCOMING,
        RoundStatus.VACANCY_PREPARED,
        RoundStatus.ALLOTMENT_PUBLISHED,
      ];
      if (!resettable.includes(round.status)) {
        throw new BadRequestException(
          'Cannot reset a round once reporting has started.',
        );
      }

      const [{ cnt }] = await manager.query(
        `SELECT COUNT(*) AS cnt FROM allotments WHERE round_id = ? AND status = ?`,
        [roundId, AllotmentStatus.PERMANENT_ADMITTED],
      );

      if (n(cnt) > 0) {
        throw new BadRequestException(
          'Students of this round are already admitted; the round cannot be reset',
        );
      }

      if (!isTrial && round.roundNumber > 1) {
        // ADAPT: also filter by academic year / cycle if rounds are numbered per cycle.
        const previous = await manager.findOne(AllotmentRound, {
          where: { roundNumber: round.roundNumber - 1 },
        });

        if (previous) {
          await manager.query(
            `UPDATE admissions a
             JOIN allotments cur ON cur.id=a.allotment_id AND cur.round_id=?
             JOIN allotments p ON p.round_id=? AND p.application_id=cur.application_id
                AND p.college_course_id=cur.college_course_id AND p.status='TEMPORARY_ADMITTED'
             LEFT JOIN withdrawal_requests w ON w.allotment_id=cur.id AND w.status='PENDING'
             SET a.allotment_id=p.id, a.admitted_quota=p.allotted_quota, w.allotment_id=p.id
             WHERE cur.status='TEMPORARY_ADMITTED' AND a.admission_type='TEMPORARY'
               AND a.status IN ('ACTIVE','WITHDRAWAL_REQUESTED')`,[roundId,previous.id]);
          await manager.query(
            `UPDATE admissions a JOIN allotments p ON p.id=a.allotment_id
             JOIN allotments cur ON cur.application_id=p.application_id AND cur.round_id=?
             SET a.status='ACTIVE', a.ended_at=NULL
             WHERE p.round_id=? AND p.status='UPGRADED_RELIEVED' AND cur.status='ALLOTTED'
               AND a.status='UPGRADED' AND a.admission_type='TEMPORARY'`,[roundId,previous.id]);
          await manager.query(
            `UPDATE allotments p
               JOIN allotments cur ON cur.application_id = p.application_id AND cur.round_id = ?
                                  AND cur.is_trial = false AND cur.status = ?
                SET p.status = ?
              WHERE p.round_id = ? AND p.is_trial = false AND p.status = ?`,
            [
              roundId,
              AllotmentStatus.ALLOTTED,
              AllotmentStatus.TEMPORARY_ADMITTED,
              previous.id,
              AllotmentStatus.UPGRADED_RELIEVED,
            ],
          );
        }
      }

      const result = await manager.delete(Allotment, { roundId });
      await manager.delete(SeatVacancy, { roundId });
      await manager.update(
        AllotmentRound,
        { id: roundId },
        { status: RoundStatus.UPCOMING },
      );

      this.logger.warn(
        `Reset ${result.affected || 0} allotment records for round ${round.roundNumber}`,
      );
      return { deletedCount: result.affected || 0 };
    });
  }

  async getAllotmentStats(roundId: string): Promise<AllotmentStatsResult> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) throw new NotFoundException(`Round ${roundId} not found`);

    const [totalResult] = await this.dataSource.query(
      `SELECT COUNT(*) AS total FROM allotments WHERE round_id = ?`,
      [roundId],
    );
    const statusResults = await this.dataSource.query(
      `SELECT status, COUNT(*) AS count FROM allotments WHERE round_id = ? GROUP BY status`,
      [roundId],
    );
    const byStatus: Record<string, number> = {};
    for (const row of statusResults) byStatus[row.status] = n(row.count);

    const [trialResult] = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM allotments WHERE round_id = ? AND is_trial = true`,
      [roundId],
    );
    const [productionResult] = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM allotments WHERE round_id = ? AND is_trial = false`,
      [roundId],
    );

    return {
      total: n(totalResult.total),
      byStatus,
      byTrial: {
        trial: n(trialResult.count),
        production: n(productionResult.count),
      },
    };
  }

  private async validateCategoryRankLists(): Promise<void> {
    const rankLists = await this.dataSource.query(
      `SELECT DISTINCT crl.college_course_id
         FROM category_rank_list crl
         JOIN category_rank_list_runs run ON run.id = crl.category_rank_list_run_id
        WHERE run.status = 'completed'
        LIMIT 1`,
    );
    if (rankLists.length === 0) {
      this.logger.warn(
        'No category rank lists found. Reserved-category allotment may have no candidates.',
      );
    }
  }

  // Scaffold stubs from the Nest generator. They are exposed by the admin controller and
  // return placeholder strings; remove them (and the matching routes) or implement them.
  create(createAllotmentDto: CreateAllotmentDto) {
    return 'This action adds a new allotment';
  }
  findAll() {
    return `This action returns all allotment`;
  }
  findOne(id: number) {
    return `This action returns a #${id} allotment`;
  }
  update(id: number, updateAllotmentDto: UpdateAllotmentDto) {
    return `This action updates a #${id} allotment`;
  }
  remove(id: number) {
    return `This action removes a #${id} allotment`;
  }
}
