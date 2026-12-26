import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { requireApprovedRankings } from '@/modules/rank-lists/services/paired-rank-lists';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '@/modules/allotment/entities/allotment-round.entity';
import {
  Allotment,
  AllotmentQuotaType,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { CategoryRankList } from '@/modules/rank-lists/entities/category-rank-list.entity';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

// ── Interfaces ─────────────────────────────────────────────────────────────

interface CandidateHold {
  applicationId: string;
  allotmentId: string;
  collegeCourseId: string;
  preferenceNumber: number;
  quota: AllotmentQuotaType;
}

interface SeatMatrixQuotaSnapshot {
  collegeCourseId: string;
  generalAvailable: number;
  scAvailable: number;
  stAvailable: number;
  sebcEtbAvailable: number;
  sebcMuAvailable: number;
  sebcLcAvailable: number;
  sebcObxAvailable: number;
  sebcObhAvailable: number;
  ewsAvailable: number;
  pwbdAvailable: number;
  transgenderAvailable: number;
  sportsAvailable: number;
  govtHomeAvailable: number;
  lakshadweepAvailable: number;
  jkAvailable: number;
  andamanAvailable: number;
  klmAvailable: number;
  ulmAvailable: number;
  strifeHitAvailable: number;
  kashmiriMigrantAvailable: number;
  armedForcesAvailable: number;
  communityAvailable: number;
  managementAvailable: number;
}

interface CandidateApplication {
  applicationId: string;
  reservationCategoryCode: string;
  pwdStatus: boolean;
  options: {
    optionId: string;
    collegeCourseId: string;
    priorityNumber: number;
    indexTotal: string;
    rankGeneral: number;
  }[];
}

interface CategoryRankListCandidate {
  applicationId: string;
  collegeCourseId: string;
  reservationCategoryCode: string;
  categoryRank: number;
  indexTotal: string;
  // pwdStatus: boolean;
  options: {
    optionId: string;
    collegeCourseId: string;
    indexTotal: number;
    priorityNumber: number;
    categoryRank: number;
  }[];
}

export interface AllotmentEngineResult {
  totalAllotted: number;
  generalPhase: number;
  categoryPhase: number;
}

interface CandidateHold {
  applicationId: string;
  allotmentId: string;
  collegeCourseId: string;
  preferenceNumber: number;
  quota: AllotmentQuotaType;
}

// /** In-memory snapshot of seat quotas during trial allotment (no database writes). */
// interface SeatMatrixQuotaSnapshot {
//   collegeCourseId: string;
//   generalAvailable: number;
//   scAvailable: number;
//   stAvailable: number;
//   sebcEtbAvailable: number;
//   sebcMuAvailable: number;
//   sebcLcAvailable: number;
//   sebcObxAvailable: number;
//   sebcObhAvailable: number;
//   ewsAvailable: number;
//   pwbdAvailable: number;
//   transgenderAvailable: number;
//   sportsAvailable: number;
//   govtHomeAvailable: number;
//   lakshadweepAvailable: number;
//   jkAvailable: number;
//   andamanAvailable: number;
//   klmAvailable: number;
//   ulmAvailable: number;
//   strifeHitAvailable: number;
//   kashmiriMigrantAvailable: number;
//   armedForcesAvailable: number;
//   communityAvailable: number;
//   managementAvailable: number;
// }

// interface CandidateApplication {
//   applicationId: string;
//   reservationCategory: string;
//   pwdStatus: boolean;
//   nominee: string | null;
//   options: {
//     optionId: string;
//     collegeCourseId: string;
//     priorityNumber: number;
//     indexTotal: string;
//     rankGeneral: number;
//   }[];
// }

@Injectable()
export class AllotmentEngineService {
  private readonly logger = new Logger(AllotmentEngineService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AllotmentRound)
    private readonly roundRepo: Repository<AllotmentRound>,
  ) {}

  /**
   * Main entry point for allotment execution.
   * Routes to trial or production path based on RoundType.
   */
  async executeAllotment(
    roundId: string,
    academicYear: string,
  ): Promise<{ totalAllotted: number }> {
    const round = await this.roundRepo.findOne({ where: { id: roundId } });
    if (!round) throw new NotFoundException('Allotment round not found');

    if (
      round.status === RoundStatus.ALLOTMENT_PUBLISHED ||
      round.status === RoundStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'This allotment round has already been published/completed',
      );
    }

    // Route to appropriate allotment method
    if (round.roundType === RoundType.SPOT_ADMISSION) {
      throw new BadRequestException('Spot admission is unavailable through the legacy engine');
    }
    if (round.roundType === RoundType.TRIAL) {
      return this.executeTrialAllotment(roundId, academicYear);
    } else {
      return this.executeActualAllotment(roundId, academicYear);
    }
  }

  /**
   * TRIAL ALLOTMENT PATH
   *
   * Flow:
   * 1. Load SeatMatrix into in-memory quota map
   * 2. Execute Phase 1: General merit allotment
   * 3. Execute Phase 2: Category allotment for unallocated
   * 4. Save Allotment records with isTrial=true (NO expiry)
   * 5. SeatVacancy is never touched
   * 6. Trial data is permanent audit trail
   *
   * @param roundId - Allotment round ID
   * @param academicYear - Academic year
   * @returns Result with phase breakdown
   */

  private async executeTrialAllotment(
    roundId: string,
    academicYear: string,
  ): Promise<AllotmentEngineResult> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await requireOpenAdmissions(manager);
      await requireApprovedRankings(manager);
      // Set round to RUNNING
      const round = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
      });
      if (!round) throw new NotFoundException('Round not found');

      round.status = RoundStatus.ALLOTMENT_RUNNING;
      await manager.save(AllotmentRound, round);

      this.logger.log(
        `Starting TRIAL allotment for Round ${round.roundNumber}...`,
      );

      // 1. Load SeatMatrix into in-memory quota snapshot map
      const seatMatrices = await manager.find(SeatMatrix, {
        where: { academicYear },
      });

      const quotaSnapshots = new Map<string, SeatMatrixQuotaSnapshot>();
      for (const matrix of seatMatrices) {
        quotaSnapshots.set(matrix.collegeCourseId, {
          collegeCourseId: matrix.collegeCourseId,
          generalAvailable: matrix.generalSeats,
          scAvailable: matrix.scSeats,
          stAvailable: matrix.stSeats,
          sebcEtbAvailable: matrix.sebcEtbSeats,
          sebcMuAvailable: matrix.sebcMuSeats,
          sebcLcAvailable: matrix.sebcLcSeats,
          sebcObxAvailable: matrix.sebcObxSeats,
          sebcObhAvailable: matrix.sebcObhSeats,
          ewsAvailable: matrix.ewsSeats,
          pwbdAvailable: matrix.pwbdSeats,
          transgenderAvailable: matrix.transgenderSeats,
          sportsAvailable: matrix.sportsSeats,
          govtHomeAvailable: matrix.childrensHomeSeats,
          lakshadweepAvailable: matrix.lakshadweepSeats,
          jkAvailable: matrix.jkSeats,
          andamanAvailable: matrix.andamanSeats,
          klmAvailable: matrix.klmSeats,
          ulmAvailable: matrix.ulmSeats,
          strifeHitAvailable: matrix.strifeHitSeats,
          kashmiriMigrantAvailable: matrix.kashmiriQuotaSeats,
          armedForcesAvailable: matrix.armedForcesSeats,
          communityAvailable: matrix.communitySeats,
          managementAvailable: matrix.managementSeats,
        });
      }

      const newAllotments: Partial<Allotment>[] = [];

      // 2. Load permanently admitted candidates (exclude from trial)
      const permanentlyAdmitted = await manager
        .createQueryBuilder(Allotment, 'a')
        .select('DISTINCT a.application_id', 'applicationId')
        .where('a.status IN (:...statuses)', {
          statuses: [AllotmentStatus.PERMANENT_ADMITTED, AllotmentStatus.WITHDRAWN, AllotmentStatus.ADMISSION_CANCELLED],
        })
        .andWhere('a.is_trial = false')
        .getRawMany<{ applicationId: string }>();

      const excludedAppIds = new Set<string>(
        permanentlyAdmitted.map((p) => p.applicationId),
      );

      this.logger.log('Phase 1: General Merit Allotment starting...');

      const generalPhaseResult = await this.executeGeneralPhaseAllotment(
        manager,
        round,
        academicYear,
        quotaSnapshots,
        excludedAppIds,
        newAllotments,
      );

      this.logger.log(
        `✅ Phase 1 completed: ${generalPhaseResult} seats allotted.`,
      );

      // PHASE 2: Category Allotment
      this.logger.log('Phase 2: Category Allotment starting...');
      const categoryPhaseResult = await this.executeCategoryPhaseAllotment(
        manager,
        round,
        academicYear,
        quotaSnapshots,
        excludedAppIds,
        newAllotments,
      );

      this.logger.log(
        `✅ Phase 2 completed: ${categoryPhaseResult} seats allotted.`,
      );

      // 3. Persist only Allotment records
      if (newAllotments.length > 0) {
        await manager.save(Allotment, newAllotments);
      }

      // 4. Mark round as published
      round.status = RoundStatus.ALLOTMENT_PUBLISHED;
      await manager.save(AllotmentRound, round);

      const totalAllotted = generalPhaseResult + categoryPhaseResult;
      this.logger.log(
        `✅ Trial allotment completed: ${totalAllotted} seats (General: ${generalPhaseResult}, Category: ${categoryPhaseResult}). Data persisted for audit.`,
      );

      return {
        totalAllotted,
        generalPhase: generalPhaseResult,
        categoryPhase: categoryPhaseResult,
      };
    });
  }

  /**
   * PHASE 1: General Merit Allotment (Trial)
   *
   * Process candidates from GeneralRankList
   * Allocate from Open Merit quota first
   * Track allocated applicationIds to skip them in Phase 2
   *
   * @private
   */
  private async executeGeneralPhaseAllotment(
    manager: any,
    round: AllotmentRound,
    academicYear: string,
    quotaSnapshots: Map<string, SeatMatrixQuotaSnapshot>,
    excludedAppIds: Set<string>,
    newAllotments: Partial<Allotment>[],
  ): Promise<number> {
    // Load general rank list with reservation category info
    const generalRankEntries = await manager
      .createQueryBuilder(GeneralRankList, 'grl')
      .innerJoin(
        'general_rank_list_runs',
        'approvedGeneral',
        "approvedGeneral.id = grl.rank_list_run_id AND approvedGeneral.college_course_id = grl.college_course_id AND approvedGeneral.status = 'completed' AND approvedGeneral.approved_by IS NOT NULL",
      )
      .innerJoin(
        'category_rank_list_runs',
        'approvedCategory',
        "approvedCategory.id = approvedGeneral.id AND approvedCategory.college_course_id = approvedGeneral.college_course_id AND approvedCategory.status = 'completed' AND approvedCategory.approved_by = approvedGeneral.approved_by",
      )
      .leftJoinAndSelect(
        ReservationCategory,
        'rc',
        'rc.id = grl.reservation_category_id',
      )
      .innerJoinAndSelect(
        ApplicantOption,
        'ao',
        'ao.application_id = grl.application_id AND ao.college_course_id = grl.college_course_id AND ao.is_active = true',
      )
      .select([
        'grl.application_id as applicationId',
        'grl.college_course_id as collegeCourseId',
        'grl.rank_general as rankGeneral',
        'grl.index_total as indexTotal',
        'rc.code as reservationCategoryCode',
        'grl.pwd_status as pwdStatus',
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      .orderBy('ao.priority_number', 'ASC')
      .addOrderBy('grl.rank_general', 'ASC')
      // .addOrderBy('grl.index_total', 'DESC')
      // .addOrderBy('ao.priority_number', 'ASC')
      .getRawMany();

    // Group by applicant
    const applicantMap = new Map<string, CandidateApplication>();
    for (const entry of generalRankEntries) {
      if (excludedAppIds.has(entry.applicationId)) continue;

      if (!applicantMap.has(entry.applicationId)) {
        applicantMap.set(entry.applicationId, {
          applicationId: entry.applicationId,
          reservationCategoryCode: entry.reservationCategoryCode,
          pwdStatus: Boolean(entry.pwdStatus),
          options: [],
        });
      }

      applicantMap.get(entry.applicationId)!.options.push({
        optionId: entry.optionId,
        collegeCourseId: entry.collegeCourseId,
        priorityNumber: Number(entry.priorityNumber),
        indexTotal: entry.indexTotal,
        rankGeneral: Number(entry.rankGeneral),
      });
    }
    console.log(applicantMap);
    // Allocate
    let generalPhaseAllotted = 0;
    const allocatedInGeneral = new Set<string>();

    for (const [appId, candidate] of applicantMap.entries()) {
      for (const option of candidate.options) {
        const snapshot = quotaSnapshots.get(option.collegeCourseId);
        if (!snapshot) continue;

        // For general phase, try OPEN MERIT quota first
        const availableQuota = this.determineAvailableQuotaForGeneral(
          candidate,
          snapshot,
        );

        if (availableQuota) {
          this.decrementVacancySnapshot(snapshot, availableQuota);

          newAllotments.push({
            roundId: round.id,
            applicationId: appId,
            collegeCourseId: option.collegeCourseId,
            applicantOptionId: option.optionId,
            allottedPreferenceNumber: option.priorityNumber,
            allottedQuota: availableQuota,
            indexMark: option.indexTotal,
            generalRank: option.rankGeneral,
            status: AllotmentStatus.ALLOTTED,
            isTrial: true,
          });

          allocatedInGeneral.add(appId);
          generalPhaseAllotted++;
          break;
        }
      }
    }
    // Mark allocated candidates so they're skipped in Phase 2
    allocatedInGeneral.forEach((id) => excludedAppIds.add(id));

    return generalPhaseAllotted;
  }

  /**
   * PHASE 2: Category Allotment (Trial)
   *
   * Process candidates from CategoryRankList who didn't get seats in Phase 1
   * Allocate from their respective reservation category quotas
   * Uses category-wise ranking, not general merit
   *
   * @private
   */

  private async executeCategoryPhaseAllotment(
    manager: any,
    round: AllotmentRound,
    academicYear: string,
    quotaSnapshots: Map<string, SeatMatrixQuotaSnapshot>,
    excludedAppIds: Set<string>,
    newAllotments: Partial<Allotment>[],
  ): Promise<number> {
    // Load category rank list
    const categoryRankEntries = await manager
      .createQueryBuilder(CategoryRankList, 'crl')
      .innerJoin(
        'general_rank_list_runs',
        'approvedGeneral',
        "approvedGeneral.id = crl.category_rank_list_run_id AND approvedGeneral.college_course_id = crl.college_course_id AND approvedGeneral.status = 'completed' AND approvedGeneral.approved_by IS NOT NULL",
      )
      .innerJoin(
        'category_rank_list_runs',
        'approvedCategory',
        "approvedCategory.id = approvedGeneral.id AND approvedCategory.college_course_id = approvedGeneral.college_course_id AND approvedCategory.status = 'completed' AND approvedCategory.approved_by = approvedGeneral.approved_by",
      )
      .leftJoinAndSelect(
        ReservationCategory,
        'rc',
        'rc.id = crl.reservation_category_id',
      )
      .innerJoinAndSelect(
        ApplicantOption,
        'ao',
        'ao.application_id = crl.application_id AND ao.college_course_id = crl.college_course_id AND ao.is_active = true',
      )
      .select([
        'crl.application_id as applicationId',
        'crl.college_course_id as collegeCourseId',
        'crl.category_rank as categoryRank',
        'crl.index_total as indexTotal',
        'rc.code as reservationCategoryCode',
        // 'crl.pwd_status as pwdStatus',
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      .orderBy('rc.code', 'ASC')
      .addOrderBy('ao.priority_number', 'ASC')
      .addOrderBy('crl.category_rank', 'ASC')
      .getRawMany();

    // Group by category, then by applicant
    const categoryMap = new Map<
      string,
      Map<string, CategoryRankListCandidate>
    >();

    for (const entry of categoryRankEntries) {
      if (excludedAppIds.has(entry.applicationId)) continue;

      const categoryCode = entry.reservationCategoryCode;

      if (!categoryMap.has(categoryCode)) {
        categoryMap.set(categoryCode, new Map());
      }

      const categoryGroup = categoryMap.get(categoryCode)!;

      if (!categoryGroup.has(entry.applicationId)) {
        categoryGroup.set(entry.applicationId, {
          applicationId: entry.applicationId,
          collegeCourseId: entry.collegeCourseId,
          reservationCategoryCode: categoryCode,
          categoryRank: Number(entry.categoryRank),
          indexTotal: entry.indexTotal,
          // pwdStatus: Boolean(entry.pwdStatus),
          options: [],
        });
      }

      categoryGroup.get(entry.applicationId)!.options.push({
        optionId: entry.optionId,
        collegeCourseId: entry.collegeCourseId,
        priorityNumber: Number(entry.priorityNumber),
        indexTotal: Number(entry.indexTotal),
        categoryRank: Number(entry.categoryRank),
      });
    }

    // Allocate by category (maintains statutory reserve integrity)
    let categoryPhaseAllotted = 0;

    for (const [categoryCode, categoryGroup] of categoryMap.entries()) {
      for (const [appId, candidate] of categoryGroup.entries()) {
        for (const option of candidate.options) {
          const snapshot = quotaSnapshots.get(option.collegeCourseId);
          if (!snapshot) continue;

          // For category phase, check the specific category quota
          const availableQuota = this.determineAvailableQuotaForCategory(
            categoryCode,
            // candidate,
            snapshot,
          );

          if (availableQuota) {
            this.decrementVacancySnapshot(snapshot, availableQuota);

            newAllotments.push({
              roundId: round.id,
              applicationId: appId,
              collegeCourseId: candidate.collegeCourseId,
              applicantOptionId: option.optionId,
              allottedPreferenceNumber: option.priorityNumber,
              allottedQuota: availableQuota,
              indexMark: candidate.indexTotal,
              generalRank: candidate.categoryRank,
              status: AllotmentStatus.ALLOTTED,
              isTrial: true,
            });

            categoryPhaseAllotted++;
            excludedAppIds.add(appId);
            break;
          }
        }
      }
    }

    return categoryPhaseAllotted;
  }

  /**
   * PRODUCTION ALLOTMENT PATH (Round 1, Round 2, Supplementary, etc.)
   *
   * Flow:
   * 1. Load SeatVacancy records (pre-prepared by prepareVacanciesForRound)
   * 2. Load candidate holds from previous round
   * 3. Allocate seats, managing upgrades/downgrades
   * 4. Update SeatVacancy table (decrement available, increment allotted)
   * 5. Save Allotment records with isTrial=false
   */
  private async executeActualAllotment(
    roundId: string,
    academicYear: string,
  ): Promise<{ totalAllotted: number }> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await requireOpenAdmissions(manager);
      await requireApprovedRankings(manager);
      const round = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
      });
      if (!round) throw new NotFoundException('Round not found');

      round.status = RoundStatus.ALLOTMENT_RUNNING;
      await manager.save(AllotmentRound, round);

      this.logger.log(
        `Starting PRODUCTION allotment for Round ${round.roundNumber}...`,
      );

      // 1. Load candidate holds from previous round (if applicable)
      const existingHolds = new Map<string, CandidateHold>();
      if (
        round.roundType !== RoundType.FIRST_ALLOTMENT &&
        round.roundNumber > 1
      ) {
        const previousRound = await manager.findOne(AllotmentRound, {
          where: { roundNumber: round.roundNumber - 1 },
        });

        if (previousRound) {
          const tempAdmissions = await manager.find(Allotment, {
            where: {
              roundId: previousRound.id,
              status: AllotmentStatus.TEMPORARY_ADMITTED,
              isTrial: false, // Only production holds
            },
          });

          for (const temp of tempAdmissions) {
            existingHolds.set(temp.applicationId, {
              applicationId: temp.applicationId,
              allotmentId: temp.id,
              collegeCourseId: temp.collegeCourseId,
              preferenceNumber: temp.allottedPreferenceNumber,
              quota: temp.allottedQuota,
            });
          }
        }
      }

      // 2. Load permanently admitted candidates (exclude from allotment)
      const permanentlyAdmitted = await manager
        .createQueryBuilder(Allotment, 'a')
        .select('DISTINCT a.application_id', 'applicationId')
        .where('a.status IN (:...statuses)', {
          statuses: [AllotmentStatus.PERMANENT_ADMITTED, AllotmentStatus.WITHDRAWN, AllotmentStatus.ADMISSION_CANCELLED],
        })
        .andWhere('a.is_trial = false')
        .getRawMany();

      const excludedAppIds = new Set<string>(
        permanentlyAdmitted.map((p) => p.applicationId),
      );

      // 3. Load SeatVacancy records (prepared in advance)
      const vacancyRecords = await manager.find(SeatVacancy, {
        where: { roundId: round.id, academicYear },
      });

      const vacancyMap = new Map<string, SeatVacancy>();
      vacancyRecords.forEach((v) => vacancyMap.set(v.collegeCourseId, v));

      if (vacancyMap.size === 0) {
        throw new BadRequestException(
          `No vacancies prepared for round ${round.roundNumber}. Run prepareVacanciesForRound first.`,
        );
      }

      const newAllotments: Partial<Allotment>[] = [];

      // PHASE 1: General Merit
      this.logger.log('Phase 1: General Merit Allotment starting...');
      const generalPhaseResult =
        await this.executeGeneralPhaseProductionAllotment(
          manager,
          round,
          academicYear,
          vacancyMap,
          excludedAppIds,
          existingHolds,
          newAllotments,
        );

      this.logger.log(
        `✅ Phase 1 completed: ${generalPhaseResult} seats allotted.`,
      );

      // PHASE 2: Category
      this.logger.log('Phase 2: Category Allotment starting...');
      const categoryPhaseResult =
        await this.executeCategoryPhaseProductionAllotment(
          manager,
          round,
          academicYear,
          vacancyMap,
          excludedAppIds,
          existingHolds,
          newAllotments,
        );

      this.logger.log(
        `✅ Phase 2 completed: ${categoryPhaseResult} seats allotted.`,
      );

      // Persist
      if (newAllotments.length > 0) {
        await manager.save(Allotment, newAllotments);
      }

      for (const vacancy of vacancyMap.values()) {
        await manager.save(SeatVacancy, vacancy);
      }

      round.status = RoundStatus.ALLOTMENT_PUBLISHED;
      await manager.save(AllotmentRound, round);

      const totalAllotted = generalPhaseResult + categoryPhaseResult;
      this.logger.log(
        `✅ Production allotment completed: ${totalAllotted} seats (General: ${generalPhaseResult}, Category: ${categoryPhaseResult}).`,
      );

      return {
        totalAllotted,
        generalPhase: generalPhaseResult,
        categoryPhase: categoryPhaseResult,
      };
    });
  }

  /**
   * PHASE 1: General Merit Production Allotment
   *
   * @private
   */
  private async executeGeneralPhaseProductionAllotment(
    manager: any,
    round: AllotmentRound,
    academicYear: string,
    vacancyMap: Map<string, SeatVacancy>,
    excludedAppIds: Set<string>,
    existingHolds: Map<string, CandidateHold>,
    newAllotments: Partial<Allotment>[],
  ): Promise<number> {
    const generalRankEntries = await manager
      .createQueryBuilder(GeneralRankList, 'grl')
      .innerJoin(
        'general_rank_list_runs',
        'approvedGeneral',
        "approvedGeneral.id = grl.rank_list_run_id AND approvedGeneral.college_course_id = grl.college_course_id AND approvedGeneral.status = 'completed' AND approvedGeneral.approved_by IS NOT NULL",
      )
      .innerJoin(
        'category_rank_list_runs',
        'approvedCategory',
        "approvedCategory.id = approvedGeneral.id AND approvedCategory.college_course_id = approvedGeneral.college_course_id AND approvedCategory.status = 'completed' AND approvedCategory.approved_by = approvedGeneral.approved_by",
      )
      .leftJoinAndSelect(
        ReservationCategory,
        'rc',
        'rc.id = grl.reservation_category_id',
      )
      .innerJoinAndSelect(
        ApplicantOption,
        'ao',
        'ao.application_id = grl.application_id AND ao.college_course_id = grl.college_course_id AND ao.is_active = true',
      )
      .select([
        'grl.application_id as applicationId',
        'grl.college_course_id as collegeCourseId',
        'grl.rank_general as rankGeneral',
        'grl.index_total as indexTotal',
        'rc.code as reservationCategoryCode',
        'grl.pwd_status as pwdStatus',
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      .orderBy('grl.index_total', 'DESC')
      .addOrderBy('grl.rank_general', 'ASC')
      .addOrderBy('ao.priority_number', 'ASC')
      .getRawMany();

    const applicantMap = new Map<string, CandidateApplication>();
    for (const entry of generalRankEntries) {
      if (excludedAppIds.has(entry.applicationId)) continue;

      if (!applicantMap.has(entry.applicationId)) {
        applicantMap.set(entry.applicationId, {
          applicationId: entry.applicationId,
          reservationCategoryCode: entry.reservationCategoryCode,
          pwdStatus: Boolean(entry.pwdStatus),
          options: [],
        });
      }

      applicantMap.get(entry.applicationId)!.options.push({
        optionId: entry.optionId,
        collegeCourseId: entry.collegeCourseId,
        priorityNumber: Number(entry.priorityNumber),
        indexTotal: entry.indexTotal,
        rankGeneral: Number(entry.rankGeneral),
      });
    }

    let generalPhaseAllotted = 0;
    const allocatedInGeneral = new Set<string>();

    for (const [appId, candidate] of applicantMap.entries()) {
      const currentHold = existingHolds.get(appId);
      let allottedThisRound = false;

      for (const option of candidate.options) {
        if (
          currentHold &&
          option.priorityNumber >= currentHold.preferenceNumber
        ) {
          break;
        }

        const vacancy = vacancyMap.get(option.collegeCourseId);
        if (!vacancy) continue;

        const availableQuota = this.determineAvailableQuotaForGeneral(
          candidate,
          vacancy as any,
        );

        if (availableQuota) {
          this.decrementVacancy(vacancy, availableQuota);

          if (currentHold) {
            const oldVacancy = vacancyMap.get(currentHold.collegeCourseId);
            if (oldVacancy) {
              this.incrementVacancy(oldVacancy, currentHold.quota);
            }

            await manager.update(
              Allotment,
              { id: currentHold.allotmentId },
              { status: AllotmentStatus.UPGRADED_RELIEVED },
            );
          }

          newAllotments.push({
            roundId: round.id,
            applicationId: appId,
            collegeCourseId: option.collegeCourseId,
            applicantOptionId: option.optionId,
            allottedPreferenceNumber: option.priorityNumber,
            allottedQuota: availableQuota,
            indexMark: option.indexTotal,
            generalRank: option.rankGeneral,
            status: AllotmentStatus.ALLOTTED,
            isTrial: false,
          });

          allottedThisRound = true;
          allocatedInGeneral.add(appId);
          generalPhaseAllotted++;
          break;
        }
      }

      if (!allottedThisRound && currentHold) {
        newAllotments.push({
          roundId: round.id,
          applicationId: appId,
          collegeCourseId: currentHold.collegeCourseId,
          applicantOptionId: '',
          allottedPreferenceNumber: currentHold.preferenceNumber,
          allottedQuota: currentHold.quota,
          indexMark: '0.00',
          generalRank: 0,
          status: AllotmentStatus.TEMPORARY_ADMITTED,
          isTrial: false,
        });
      }
    }

    allocatedInGeneral.forEach((id) => excludedAppIds.add(id));
    return generalPhaseAllotted;
  }

  /**
   * PHASE 2: Category Allotment Production
   *
   * @private
   */
  private async executeCategoryPhaseProductionAllotment(
    manager: any,
    round: AllotmentRound,
    academicYear: string,
    vacancyMap: Map<string, SeatVacancy>,
    excludedAppIds: Set<string>,
    existingHolds: Map<string, CandidateHold>,
    newAllotments: Partial<Allotment>[],
  ): Promise<number> {
    const categoryRankEntries = await manager
      .createQueryBuilder(CategoryRankList, 'crl')
      .innerJoin(
        'general_rank_list_runs',
        'approvedGeneral',
        "approvedGeneral.id = crl.category_rank_list_run_id AND approvedGeneral.college_course_id = crl.college_course_id AND approvedGeneral.status = 'completed' AND approvedGeneral.approved_by IS NOT NULL",
      )
      .innerJoin(
        'category_rank_list_runs',
        'approvedCategory',
        "approvedCategory.id = approvedGeneral.id AND approvedCategory.college_course_id = approvedGeneral.college_course_id AND approvedCategory.status = 'completed' AND approvedCategory.approved_by = approvedGeneral.approved_by",
      )
      .leftJoinAndSelect(
        ReservationCategory,
        'rc',
        'rc.id = crl.reservation_category_id',
      )
      .innerJoinAndSelect(
        ApplicantOption,
        'ao',
        'ao.application_id = crl.application_id AND ao.college_course_id = crl.college_course_id AND ao.is_active = true',
      )
      .select([
        'crl.application_id as applicationId',
        'crl.college_course_id as collegeCourseId',
        'crl.category_rank as categoryRank',
        'crl.index_total as indexTotal',
        'rc.code as reservationCategoryCode',
        // 'crl.pwd_status as pwdStatus',
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      .orderBy('rc.code', 'ASC')
      .addOrderBy('crl.category_rank', 'ASC')
      .addOrderBy('ao.priority_number', 'ASC')
      .getRawMany();

    const categoryMap = new Map<
      string,
      Map<string, CategoryRankListCandidate>
    >();

    for (const entry of categoryRankEntries) {
      if (excludedAppIds.has(entry.applicationId)) continue;

      const categoryCode = entry.reservationCategoryCode;

      if (!categoryMap.has(categoryCode)) {
        categoryMap.set(categoryCode, new Map());
      }

      const categoryGroup = categoryMap.get(categoryCode)!;

      if (!categoryGroup.has(entry.applicationId)) {
        categoryGroup.set(entry.applicationId, {
          applicationId: entry.applicationId,
          collegeCourseId: entry.collegeCourseId,
          reservationCategoryCode: categoryCode,
          categoryRank: Number(entry.categoryRank),
          indexTotal: entry.indexTotal,
          // pwdStatus: Boolean(entry.pwdStatus),
          options: [],
        });
      }

      categoryGroup.get(entry.applicationId)!.options.push({
        optionId: entry.optionId,
        collegeCourseId: entry.collegeCourseId,
        indexTotal: entry.indexTotal,
        priorityNumber: Number(entry.priorityNumber),
        categoryRank: Number(entry.categoryRank),
      });
    }

    let categoryPhaseAllotted = 0;

    for (const [categoryCode, categoryGroup] of categoryMap.entries()) {
      for (const [appId, candidate] of categoryGroup.entries()) {
        const currentHold = existingHolds.get(appId);
        let allottedThisRound = false;

        for (const option of candidate.options) {
          if (
            currentHold &&
            option.priorityNumber >= currentHold.preferenceNumber
          ) {
            break;
          }

          const vacancy = vacancyMap.get(candidate.collegeCourseId);
          if (!vacancy) continue;

          const availableQuota = this.determineAvailableQuotaForCategory(
            categoryCode,
            // candidate,
            vacancy,
          );

          if (availableQuota) {
            this.decrementVacancy(vacancy, availableQuota);

            if (currentHold) {
              const oldVacancy = vacancyMap.get(currentHold.collegeCourseId);
              if (oldVacancy) {
                this.incrementVacancy(oldVacancy, currentHold.quota);
              }

              await manager.update(
                Allotment,
                { id: currentHold.allotmentId },
                { status: AllotmentStatus.UPGRADED_RELIEVED },
              );
            }

            newAllotments.push({
              roundId: round.id,
              applicationId: appId,
              collegeCourseId: candidate.collegeCourseId,
              applicantOptionId: option.optionId,
              allottedPreferenceNumber: option.priorityNumber,
              allottedQuota: availableQuota,
              indexMark: candidate.indexTotal,
              generalRank: candidate.categoryRank,
              status: AllotmentStatus.ALLOTTED,
              isTrial: false,
            });

            allottedThisRound = true;
            categoryPhaseAllotted++;
            excludedAppIds.add(appId);
            break;
          }
        }

        if (!allottedThisRound && currentHold) {
          newAllotments.push({
            roundId: round.id,
            applicationId: appId,
            collegeCourseId: currentHold.collegeCourseId,
            applicantOptionId: '',
            allottedPreferenceNumber: currentHold.preferenceNumber,
            allottedQuota: currentHold.quota,
            indexMark: '0.00',
            generalRank: 0,
            status: AllotmentStatus.TEMPORARY_ADMITTED,
            isTrial: false,
          });
        }
      }
    }

    return categoryPhaseAllotted;
  }

  // ── Quota determination & vacancy manipulation ──────────────────────────

  /**
   * Determine which quota this candidate is eligible for (trial path).
   * Uses in-memory snapshot; does not write to database.
   */
  private determineAvailableQuotaTrial(
    candidate: { reservationCategoryCode: string; pwdStatus: boolean },
    snapshot: SeatMatrixQuotaSnapshot,
  ): AllotmentQuotaType | null {
    // 1. OPEN MERIT first mandate
    if (snapshot.generalAvailable > 0) {
      return AllotmentQuotaType.OPEN_MERIT;
    }

    // 2. PWBD (supernumerary)
    // if (candidate.pwdStatus && snapshot.pwbdAvailable > 0) {
    //   return AllotmentQuotaType.PWBD;
    // }

    // 3. Category quotas
    const category = candidate.reservationCategoryCode?.toUpperCase() || '';

    if (category === SeatQuotaCategory.SC && snapshot.scAvailable > 0) {
      return AllotmentQuotaType.SC;
    }
    if (category === SeatQuotaCategory.ST && snapshot.stAvailable > 0) {
      return AllotmentQuotaType.ST;
    }
    if (
      category === SeatQuotaCategory.SEBC_ETB &&
      snapshot.sebcEtbAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_ETB;
    }
    if (
      category === SeatQuotaCategory.SEBC_MU &&
      snapshot.sebcMuAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_MU;
    }
    if (
      category === SeatQuotaCategory.SEBC_OBH &&
      snapshot.sebcObhAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_OBH;
    }
    if (
      category === SeatQuotaCategory.SEBC_LC &&
      snapshot.sebcLcAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_LC;
    }

    if (
      category === SeatQuotaCategory.SEBC_OBX &&
      snapshot.sebcObxAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_OBX;
    }

    return null;
  }

  /**
   * Determine which quota this candidate is eligible for (general phase)
   * Prioritize Open Merit, then category quotas if available
   *
   * @private
   */
  private determineAvailableQuotaForGeneral(
    candidate: { reservationCategoryCode: string; pwdStatus: boolean },
    vacancy: SeatMatrixQuotaSnapshot | SeatVacancy,
  ): AllotmentQuotaType | null {
    // 1. OPEN MERIT first mandate
    if (vacancy.generalAvailable > 0) {
      return AllotmentQuotaType.OPEN_MERIT;
    }

    // 2. PWBD (supernumerary)
    if (candidate.pwdStatus && vacancy.pwbdAvailable > 0) {
      return AllotmentQuotaType.PWBD;
    }

    // 3. If open merit exhausted, check candidate's reservation category
    return this.getQuotaForReservationCategory(
      candidate.reservationCategoryCode,
      vacancy,
    );
  }

  /**
   * Determine which quota this candidate is eligible for (category phase)
   * Use only the specific category quota
   *
   * @private
   */
  private determineAvailableQuotaForCategory(
    categoryCode: string,
    // candidate: { pwdStatus: boolean },
    vacancy: SeatMatrixQuotaSnapshot | SeatVacancy,
  ): AllotmentQuotaType | null {
    // Check PWBD first (supernumerary applies to all)
    // if (candidate.pwdStatus && vacancy.pwbdAvailable > 0) {
    //   return AllotmentQuotaType.PWBD;
    // }

    // Then check the specific category quota
    return this.getQuotaForReservationCategory(categoryCode, vacancy);
  }

  /**
   * Map reservation category code to quota type and check availability
   *
   * @private
   */
  private getQuotaForReservationCategory(
    categoryCode: string,
    vacancy: SeatMatrixQuotaSnapshot | SeatVacancy,
  ): AllotmentQuotaType | null {
    const code = categoryCode?.toUpperCase() || '';

    if (code === 'SC' && vacancy.scAvailable > 0) {
      return AllotmentQuotaType.SC;
    }
    if (code === 'ST' && vacancy.stAvailable > 0) {
      return AllotmentQuotaType.ST;
    }
    if (code === 'ETB' && vacancy.sebcEtbAvailable > 0) {
      return AllotmentQuotaType.SEBC_ETB;
    }
    if (code === 'SEBC_MU' && vacancy.sebcMuAvailable > 0) {
      return AllotmentQuotaType.SEBC_MU;
    }
    if (code === 'SEBC_OBH' && vacancy.sebcObhAvailable > 0) {
      return AllotmentQuotaType.SEBC_OBH;
    }
    if (code === 'SEBC_LC' && vacancy.sebcLcAvailable > 0) {
      return AllotmentQuotaType.SEBC_LC;
    }
    if (code === 'SEBC_OBX' && vacancy.sebcObxAvailable > 0) {
      return AllotmentQuotaType.SEBC_OBX;
    }
    if (code === 'EWS' && vacancy.ewsAvailable > 0) {
      return AllotmentQuotaType.EWS;
    }

    return null;
  }

  /**
   * Determine which quota this candidate is eligible for (production path).
   */
  private determineAvailableQuota(
    candidate: {
      reservationCategoryCode: string;
      pwdStatus: boolean;
    },
    vacancy: SeatVacancy,
  ): AllotmentQuotaType | null {
    if (vacancy.generalAvailable > 0) {
      return AllotmentQuotaType.OPEN_MERIT;
    }
    if (candidate.pwdStatus && vacancy.pwbdAvailable > 0) {
      return AllotmentQuotaType.PWBD;
    }

    const category = candidate.reservationCategoryCode?.toUpperCase() || '';

    if (category === 'SC' && vacancy.scAvailable > 0) {
      return AllotmentQuotaType.SC;
    }
    if (category === 'ST' && vacancy.stAvailable > 0) {
      return AllotmentQuotaType.ST;
    }
    if (
      (category === 'ETB' || category === 'EZHAVA') &&
      vacancy.sebcEtbAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_ETB;
    }
    if (
      (category === 'MU' || category === 'MUSLIM') &&
      vacancy.sebcMuAvailable > 0
    ) {
      return AllotmentQuotaType.SEBC_MU;
    }
    if (category === 'OBH' && vacancy.sebcObhAvailable > 0) {
      return AllotmentQuotaType.SEBC_OBH;
    }
    if (category === 'LC' && vacancy.sebcLcAvailable > 0) {
      return AllotmentQuotaType.SEBC_LC;
    }
    if (category === 'OBX' && vacancy.sebcObxAvailable > 0) {
      return AllotmentQuotaType.SEBC_OBX;
    }
    if (category === 'EWS' && vacancy.ewsAvailable > 0) {
      return AllotmentQuotaType.EWS;
    }

    return null;
  }

  /**
   * Decrement in-memory quota snapshot during trial allotment.
   */
  private decrementVacancySnapshot(
    snapshot: SeatMatrixQuotaSnapshot,
    quota: AllotmentQuotaType,
  ): void {
    switch (quota) {
      case AllotmentQuotaType.OPEN_MERIT:
        snapshot.generalAvailable--;
        break;
      case AllotmentQuotaType.SC:
        snapshot.scAvailable--;
        break;
      case AllotmentQuotaType.ST:
        snapshot.stAvailable--;
        break;
      case AllotmentQuotaType.SEBC_ETB:
        snapshot.sebcEtbAvailable--;
        break;
      case AllotmentQuotaType.SEBC_MU:
        snapshot.sebcMuAvailable--;
        break;
      case AllotmentQuotaType.SEBC_OBH:
        snapshot.sebcObhAvailable--;
        break;
      case AllotmentQuotaType.SEBC_LC:
        snapshot.sebcLcAvailable--;
        break;
      case AllotmentQuotaType.SEBC_OBX:
        snapshot.sebcObxAvailable--;
        break;
      case AllotmentQuotaType.EWS:
        snapshot.ewsAvailable--;
        break;
      case AllotmentQuotaType.PWBD:
        snapshot.pwbdAvailable--;
        break;
    }
  }

  /**
   * Decrement SeatVacancy during production allotment.
   */
  private decrementVacancy(
    vacancy: SeatVacancy,
    quota: AllotmentQuotaType,
  ): void {
    switch (quota) {
      case AllotmentQuotaType.OPEN_MERIT:
        vacancy.generalAvailable--;
        vacancy.generalAllotted++;
        break;
      case AllotmentQuotaType.SC:
        vacancy.scAvailable--;
        vacancy.scAllotted++;
        break;
      case AllotmentQuotaType.ST:
        vacancy.stAvailable--;
        vacancy.stAllotted++;
        break;
      case AllotmentQuotaType.SEBC_ETB:
        vacancy.sebcEtbAvailable--;
        vacancy.sebcEtbAllotted++;
        break;
      case AllotmentQuotaType.SEBC_MU:
        vacancy.sebcMuAvailable--;
        vacancy.sebcMuAllotted++;
        break;
      case AllotmentQuotaType.SEBC_OBH:
        vacancy.sebcObhAvailable--;
        vacancy.sebcObhAllotted++;
        break;
      case AllotmentQuotaType.SEBC_LC:
        vacancy.sebcLcAvailable--;
        vacancy.sebcLcAllotted++;
        break;
      case AllotmentQuotaType.SEBC_OBX:
        vacancy.sebcObxAvailable--;
        vacancy.sebcObxAllotted++;
        break;
      case AllotmentQuotaType.EWS:
        vacancy.ewsAvailable--;
        vacancy.ewsAllotted++;
        break;
      case AllotmentQuotaType.PWBD:
        vacancy.pwbdAvailable--;
        vacancy.pwbdAllotted++;
        break;
    }
    vacancy.totalCapAvailable = Math.max(0, vacancy.totalCapAvailable - 1);
  }

  /**
   * Increment SeatVacancy when candidate upgrades (releases old seat).
   */
  private incrementVacancy(
    vacancy: SeatVacancy,
    quota: AllotmentQuotaType,
  ): void {
    switch (quota) {
      case AllotmentQuotaType.OPEN_MERIT:
        vacancy.generalAvailable++;
        vacancy.generalAllotted--;
        break;
      case AllotmentQuotaType.SC:
        vacancy.scAvailable++;
        vacancy.scAllotted--;
        break;
      case AllotmentQuotaType.ST:
        vacancy.stAvailable++;
        vacancy.stAllotted--;
        break;
      case AllotmentQuotaType.SEBC_ETB:
        vacancy.sebcEtbAvailable++;
        vacancy.sebcEtbAllotted--;
        break;
      case AllotmentQuotaType.SEBC_MU:
        vacancy.sebcMuAvailable++;
        vacancy.sebcMuAllotted--;
        break;
      case AllotmentQuotaType.SEBC_OBH:
        vacancy.sebcObhAvailable++;
        vacancy.sebcObhAllotted--;
        break;
      case AllotmentQuotaType.SEBC_LC:
        vacancy.sebcLcAvailable++;
        vacancy.sebcLcAllotted--;
        break;
      case AllotmentQuotaType.SEBC_OBX:
        vacancy.sebcObxAvailable++;
        vacancy.sebcObxAllotted--;
        break;
      case AllotmentQuotaType.EWS:
        vacancy.ewsAvailable++;
        vacancy.ewsAllotted--;
        break;
      case AllotmentQuotaType.PWBD:
        vacancy.pwbdAvailable++;
        vacancy.pwbdAllotted--;
        break;
    }
    vacancy.totalCapAvailable++;
  }
}
