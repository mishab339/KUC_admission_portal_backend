import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { UpdateAllotmentDto } from '../dto/update-allotment.dto';
import { CreateAllotmentDto } from '../dto/create-allotment.dto';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import { SeatVacancyService } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '../entities/allotment-round.entity';
import {
  Allotment,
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

@Injectable()
export class AllotmentService {
  private readonly logger = new Logger(AllotmentService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AllotmentRound)
    private readonly roundRepo: Repository<AllotmentRound>,
    @InjectRepository(Allotment)
    private readonly allotmentRepo: Repository<Allotment>,
    private readonly allotmentEngineService: AllotmentEngineService,
    private readonly seatVacancyService: SeatVacancyService,
    private readonly categoryRankListService: CategoryRankListService,
  ) {}

  /**
   * Execute complete allotment workflow:
   * 1. Validate round state and existence
   * 2. Prepare vacancies (for production only)
   * 3. Validate category ranklists are available
   * 4. Run two-phase allotment engine (General Merit → Category)
   * 5. Return execution results with phase breakdown
   *
   * @param roundId - The allotment round ID
   * @param academicYear - Academic year (e.g., '2024-2025')
   * @returns Execution result with seat allocation counts
   * @throws NotFoundException if round not found
   * @throws ConflictException if round already published/completed
   * @throws BadRequestException if round not in VACANCY_PREPARED status
   */

  async executeAllotment(
    roundId: string,
    academicYear: string,
  ): Promise<AllotmentExecutionResult> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      // 1. Validate round exists and is in correct state
      const round = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
      });

      if (!round) {
        throw new NotFoundException(`Allotment round ${roundId} not found`);
      }

      if (
        round.status === RoundStatus.ALLOTMENT_PUBLISHED ||
        round.status === RoundStatus.COMPLETED
      ) {
        throw new ConflictException(
          `Round ${round.roundNumber} is already ${round.status}. Cannot re-execute allotment.`,
        );
      }

      if (
        round.status !== RoundStatus.VACANCY_PREPARED &&
        round.roundType !== RoundType.TRIAL
      ) {
        throw new BadRequestException(
          `Round must be in VACANCY_PREPARED status. Current status: ${round.status}`,
        );
      }

      this.logger.log(
        `🎯 Starting allotment execution for Round ${round.roundNumber} (${round.roundType})`,
      );

      // 2. Prepare vacancies for production rounds (skip for trial)
      if (round.roundType !== RoundType.TRIAL) {
        this.logger.log(
          `📋 Preparing vacancies for Round ${round.roundNumber}...`,
        );
        try {
          await this.seatVacancyService.prepareVacanciesForRound(
            roundId,
            'system',
            academicYear,
          );
          this.logger.log(`✅ Vacancies prepared`);
        } catch (error) {
          this.logger.error(`❌ Vacancy preparation failed: ${error}`);
          throw new BadRequestException(
            `Failed to prepare vacancies: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
      // 3. Generate/validate category ranklists for Phase 2
      this.logger.log(`🔢 Validating category ranklists for Phase 2...`);
      try {
        await this.validateCategoryRanklists();
        this.logger.log(`✅ Category ranklists validated`);
      } catch (error) {
        this.logger.warn(`⚠️  Category ranklist validation: ${error}`);
      }

      // 4. Execute two-phase allotment engine
      this.logger.log(
        `⚡ Executing two-phase allotment (General Merit → Category)...`,
      );

      let engineResult;

      try {
        engineResult = await this.allotmentEngineService.executeAllotment(
          roundId,
          academicYear,
        );
      } catch (error) {
        this.logger.error(`❌ Allotment engine failed: ${error}`);
        throw new BadRequestException(
          `Allotment execution failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      this.logger.log(
        `✅ Allotment complete: ${engineResult.totalAllotted} seats (General: ${engineResult.generalPhase}, Category: ${engineResult.categoryPhase})`,
      );

      // 5. Return comprehensive results
      return {
        roundId,
        roundNumber: round.roundNumber,
        totalAllotted: engineResult.totalAllotted,
        generalPhase: engineResult.generalPhase,
        categoryPhase: engineResult.categoryPhase,
        status: RoundStatus.ALLOTMENT_PUBLISHED,
        executedAt: new Date(),
      };
    });
  }

  /**
   * Get detailed allotment analysis for a round
   * Shows:
   * - Total allocations with status breakdown
   * - Phase-wise split (General Merit vs Category)
   * - Trial vs production record counts
   * - Unallocated candidate count
   * - Comparison with trial round if available
   *
   * @param roundId - The allotment round ID
   * @returns Comprehensive allotment analysis
   * @throws NotFoundException if round not found
   */

  async getAllotmentAnalysis(roundId: string): Promise<AllotmentAnalysis> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) {
      throw new NotFoundException(`Round ${roundId} not found`);
    }

    // Count allotments by trial status
    const allotmentStats = await this.dataSource.query(
      `SELECT
        is_trial,
        COUNT(*) as total,
        COUNT(CASE WHEN status = ? THEN 1 END) as allotted,
        COUNT(CASE WHEN status = ? THEN 1 END) as temp_admitted,
        COUNT(CASE WHEN status = ? THEN 1 END) as permanent_admitted
      FROM allotments
      WHERE round_id = ?
      GROUP BY is_trial`,
      [
        AllotmentStatus.ALLOTTED,
        AllotmentStatus.TEMPORARY_ADMITTED,
        AllotmentStatus.PERMANENT_ADMITTED,
        roundId,
      ],
    );

    let trialRecords = 0;
    let productionRecords = 0;
    let totalAllotted = 0;

    for (const stat of allotmentStats) {
      if (stat.is_trial) {
        trialRecords = stat.total;
      } else {
        productionRecords = stat.total;
        totalAllotted = stat.total;
      }
    }

    // Count by phase: General Merit vs Category RankList
    const phaseBreakdown = await this.dataSource.query(
      `SELECT
        CASE
          WHEN grl.id IS NOT NULL THEN 'GENERAL'
          WHEN crl.id IS NOT NULL THEN 'CATEGORY'
          ELSE 'UNKNOWN'
        END as phase,
        COUNT(*) as count
      FROM allotments a
      LEFT JOIN general_rank_list grl
        ON grl.application_id = a.application_id
        AND grl.college_course_id = a.college_course_id
        AND grl.rank_list_run_id IN (SELECT id FROM general_rank_list_runs WHERE status='completed' AND approved_by IS NOT NULL)
      LEFT JOIN category_rank_list crl
        ON crl.application_id = a.application_id
        AND crl.college_course_id = a.college_course_id
        AND crl.category_rank_list_run_id IN (SELECT id FROM category_rank_list_runs WHERE status='completed' AND approved_by IS NOT NULL)
      WHERE a.round_id = ? AND a.is_trial = false
      GROUP BY phase`,
      [roundId],
    );

    console.log(phaseBreakdown);
    let generalPhaseAllotted = 0;
    let categoryPhaseAllotted = 0;

    for (const phase of phaseBreakdown) {
      if (phase.phase === 'GENERAL') {
        generalPhaseAllotted = phase.count;
      } else if (phase.phase === 'CATEGORY') {
        categoryPhaseAllotted = phase.count;
      }
    }

    // Count unallocated candidates
    const [{ unallocatedCount }] = await this.dataSource.query(
      `SELECT COUNT(DISTINCT grl.application_id) as unallocatedCount
      FROM general_rank_list grl
         JOIN general_rank_list_runs approved ON approved.id=grl.rank_list_run_id AND approved.status='completed' AND approved.approved_by IS NOT NULL
      WHERE grl.application_id NOT IN (
          SELECT DISTINCT application_id FROM allotments WHERE round_id = ? AND is_trial = false
        )`,
      [roundId],
    );

    // Compare with trial round if available
    const trialRound = await this.roundRepo.findOne({
      where: { roundNumber: round.roundNumber, roundType: RoundType.TRIAL },
    });

    let comparisonWithTrial: any = undefined;
    if (trialRound) {
      const [trialStats] = await this.dataSource.query(
        `SELECT COUNT(*) as total FROM allotments WHERE round_id = ? AND is_trial = true`,
        [trialRound.id],
      );

      const trialTotal = trialStats.total || 0;
      comparisonWithTrial = {
        trialTotal,
        productionTotal: totalAllotted,
        difference: totalAllotted - trialTotal,
      };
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
      unallocatedCandidates: unallocatedCount || 0,
      comparisonWithTrial,
    };
  }

  /**
   * Query allotment results with filtering and pagination
   * Supports filtering by:
   * - Trial/Production status
   * - Allotment status
   * - College course
   *
   * @param roundId - The allotment round ID
   * @param filters - Query filters and pagination
   * @returns Paginated allotment records with relations
   * @throws NotFoundException if round not found
   */

  async getAllotments(
    roundId: string,
    filters?: {
      isTrial?: boolean;
      status?: AllotmentStatus;
      collegeCourseId?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<AllotmentQueryResult> {
    // Validate round exists
    const roundExists = await this.roundRepo.findOne({
      where: { id: roundId },
    });
    if (!roundExists) {
      throw new NotFoundException(`Round ${roundId} not found`);
    }

    // Build query
    let query = this.allotmentRepo
      .createQueryBuilder('a')
      .where('a.roundId = :roundId', { roundId });

    if (filters?.isTrial !== undefined) {
      query = query.andWhere('a.isTrial = :isTrial', {
        isTrial: filters.isTrial,
      });
    }

    if (filters?.status) {
      query = query.andWhere('a.status = :status', { status: filters.status });
    }

    if (filters?.collegeCourseId) {
      query = query.andWhere('a.collegeCourseId = :collegeCourseId', {
        collegeCourseId: filters.collegeCourseId,
      });
    }

    // Count total
    const total = await query.getCount();

    // Apply pagination
    const limit = Math.min(filters?.limit || 50, 1000);
    const offset = filters?.offset || 0;

    // Fetch paginated data with relations
    const data = await query
      .leftJoinAndSelect('a.application', 'app')
      .leftJoinAndSelect('a.collegeCourse', 'cc')
      .leftJoinAndSelect('a.round', 'round')
      .orderBy('a.createdAt', 'DESC')
      .skip(offset)
      .take(limit)
      .getMany();

    return {
      total,
      limit,
      offset,
      data,
    };
  }

  /**
   * Get allotment result for a specific candidate in a round
   * Includes related application, college course, and round data
   *
   * @param roundId - The allotment round ID
   * @param applicationId - The student application ID
   * @returns Allotment record with all relations
   * @throws NotFoundException if no allotment found
   */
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
   * Compare trial vs production allotment for a round number
   * Shows:
   * - Trial total allocations
   * - Production total allocations
   * - Improvements (allocated in production but not trial)
   * - Regressions (allocated in trial but not production)
   *
   * @param roundNumber - The round number (e.g., 1 for Round 1)
   * @returns Comparison analysis
   * @throws NotFoundException if trial or production round not found
   */
  async compareTrialAndProduction(
    roundNumber: number,
  ): Promise<ComparisonResult> {
    const trialRound = await this.roundRepo.findOne({
      where: { roundNumber, roundType: RoundType.TRIAL },
    });

    const productionRound = await this.roundRepo.findOne({
      where: { roundNumber, roundType: RoundType.FIRST_ALLOTMENT },
    });

    if (!trialRound || !productionRound) {
      throw new NotFoundException(
        `Trial or production round for round number ${roundNumber} not found`,
      );
    }

    // Count trial allocations
    const [trialStats] = await this.dataSource.query(
      `SELECT COUNT(*) as total FROM allotments WHERE round_id = ? AND is_trial = true`,
      [trialRound.id],
    );

    // Count production allocations
    const [productionStats] = await this.dataSource.query(
      `SELECT COUNT(*) as total FROM allotments WHERE round_id = ? AND is_trial = false`,
      [productionRound.id],
    );

    const trialTotal = trialStats.total || 0;
    const productionTotal = productionStats.total || 0;

    // Find improvements
    const [improvementStats] = await this.dataSource.query(
      `SELECT COUNT(DISTINCT a2.application_id) as count
      FROM allotments a2
      WHERE a2.round_id = ?
        AND a2.application_id NOT IN (
          SELECT application_id FROM allotments WHERE round_id = ?
        )`,
      [productionRound.id, trialRound.id],
    );

    // Find regressions
    const [regressionStats] = await this.dataSource.query(
      `SELECT COUNT(DISTINCT a1.application_id) as count
      FROM allotments a1
      WHERE a1.round_id = ?
        AND a1.application_id NOT IN (
          SELECT application_id FROM allotments WHERE round_id = ?
        )`,
      [trialRound.id, productionRound.id],
    );

    return {
      trialRound,
      productionRound,
      trialTotal,
      productionTotal,
      improvements: improvementStats.count || 0,
      regressions: regressionStats.count || 0,
    };
  }

  /**
   * Prepare allotment data before execution
   * Optionally:
   * 1. Generate/prepare vacancies
   * 2. Generate category ranklists
   *
   * @param roundId - The allotment round ID
   * @param academicYear - Academic year
   * @param userId - User triggering the preparation
   * @returns Status of preparation
   */
  async prepareAllotmentData(
    roundId: string,
    academicYear: string,
    userId: string,
  ): Promise<PreparationStatus> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) {
      throw new NotFoundException(`Round ${roundId} not found`);
    }

    const status: PreparationStatus = {
      vacanciesReady: true,
      ranklistsReady: true,
    };

    // Prepare vacancies
    if (round.roundType !== RoundType.TRIAL) {
      try {
        this.logger.log(
          `Preparing vacancies for round ${round.roundNumber}...`,
        );
        await this.seatVacancyService.prepareVacanciesForRound(
          roundId,
          userId,
          academicYear,
        );
        this.logger.log(`✅ Vacancies prepared`);
      } catch (error) {
        this.logger.error(`Failed to prepare vacancies: ${error}`);
        status.vacanciesReady = false;
        status.vacancyError =
          error instanceof Error ? error.message : String(error);
      }
    }

    // Generate category ranklists
    try {
      this.logger.log(`Generating category ranklists...`);
      const count =
        await this.categoryRankListService.generateCategoryRankList(userId);
      this.logger.log(`✅ Generated ranklists for ${count} college courses`);
    } catch (error) {
      this.logger.error(`Failed to generate category ranklists: ${error}`);
      status.ranklistsReady = false;
      status.ranklistError =
        error instanceof Error ? error.message : String(error);
    }

    return status;
  }

  /**
   * Reset allotment for a round (deletes all allotment records)
   *
   * ⚠️  USE WITH CAUTION
   * - Only for trial rounds or non-published production rounds
   * - Cannot reset COMPLETED rounds
   *
   * @param roundId - The allotment round ID
   * @returns Count of deleted records
   * @throws NotFoundException if round not found
   * @throws BadRequestException if round is COMPLETED
   */
  async resetAllotment(roundId: string): Promise<AllotmentResetResult> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) {
      throw new NotFoundException(`Round ${roundId} not found`);
    }

    if (round.status === RoundStatus.COMPLETED) {
      throw new BadRequestException(
        `Cannot reset completed allotment. Round ${round.roundNumber} is COMPLETED.`,
      );
    }

    const result = await this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      return manager.getRepository(this.allotmentRepo.target).delete({ roundId });
    });

    this.logger.warn(
      `⚠️  Reset ${result.affected || 0} allotment records for Round ${round.roundNumber}`,
    );

    return { deletedCount: result.affected || 0 };
  }
  /**
   * Get allotment statistics for a round
   * Returns counts by status and trial/production split
   *
   * @param roundId - The allotment round ID
   * @returns Allotment statistics
   */
  async getAllotmentStats(roundId: string): Promise<AllotmentStatsResult> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) {
      throw new NotFoundException(`Round ${roundId} not found`);
    }

    // Total count
    const [totalResult] = await this.dataSource.query(
      `SELECT COUNT(*) as total FROM allotments WHERE round_id = ?`,
      [roundId],
    );

    // By status
    const statusResults = await this.dataSource.query(
      `SELECT status, COUNT(*) as count FROM allotments WHERE round_id = ? GROUP BY status`,
      [roundId],
    );

    const byStatus: Record<string, number> = {};
    for (const row of statusResults) {
      byStatus[row.status] = row.count;
    }

    // By trial/production
    const [trialResult] = await this.dataSource.query(
      `SELECT COUNT(*) as count FROM allotments WHERE round_id = ? AND is_trial = true`,
      [roundId],
    );

    const [productionResult] = await this.dataSource.query(
      `SELECT COUNT(*) as count FROM allotments WHERE round_id = ? AND is_trial = false`,
      [roundId],
    );

    return {
      total: totalResult.total || 0,
      byStatus,
      byTrial: {
        trial: trialResult.count || 0,
        production: productionResult.count || 0,
      },
    };
  }
  /**
   * Validate that category ranklists are generated and available
   * Essential before running Phase 2 (category allotment)
   *
   * @private
   */
  private async validateCategoryRanklists(): Promise<void> {
    const ranklists = await this.dataSource.query(
      `SELECT DISTINCT crl.college_course_id
      FROM category_rank_list crl
      JOIN category_rank_list_runs run ON run.id = crl.category_rank_list_run_id
      WHERE run.status = 'completed'
      LIMIT 1`,
    );

    if (ranklists.length === 0) {
      this.logger.warn(
        `⚠️  No category ranklists found. Phase 2 allotment may have no candidates.`,
      );
    }
  }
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
