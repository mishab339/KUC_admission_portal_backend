import { Admission, AdmissionStatus, AdmissionType } from '@/modules/admission/entities/admission.entity';
import { WithdrawalRequest } from '@/modules/admission/entities/withdrawal-request.entity';
import { confirmedSpotChoices, requireClosedSpotWindow } from './spot-admission.service';
import { requireApprovedRankings } from '@/modules/rank-lists/services/paired-rank-lists';
import { AcademicLevel, ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { requireWindow, windowOpen } from '@/modules/applications/services/application-state';
import {
  hasConversionSettings,
  validateConversionSettings,
  prepareConversion,
  recordConversions,
} from './reservation-conversion.service';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import {
  AllotmentApplicant,
  AllotmentEngineInput,
  CourseAllotmentSummary,
  CourseSeatConfiguration,
  MERIT_QUOTA,
  RankEntry,
  ReservedSeatPool,
  runAllotment,
  verifyAllotmentOutcome,
} from '@/modules/allotment/engine/allotment.claude.engine';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '@/modules/allotment/entities/allotment-round.entity';
import {
  Allotment,
  AllotmentQuotaType,
  getSeatQuota,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { CategoryRankList } from '@/modules/rank-lists/entities/category-rank-list.entity';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { QUOTA_COLUMN_PAIRS } from '@/modules/seat-matrix/services/seat-vacancy.service';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';

export interface AllotmentEngineResult {
  totalAllotted: number;
  /** New allotments that used an OPEN_MERIT seat. */
  generalPhase: number;
  /** New allotments that used a reserved seat (PWBD or category). */
  categoryPhase: number;
  retainedHolds: number;
  upgrades: number;
}

type NumericFields = Record<string, number>;

interface QuotaPoolDefinition {
  quota: AllotmentQuotaType;

  // SeatMatrix field representing the total seat capacity
  seatMatrixField: string;

  // SeatVacancy field representing available seats
  availableSeatsField: string;

  // SeatVacancy field representing occupied seats
  allottedSeatsField: string;

  // Ranking method used for seat allocation
  rankingMethod: 'general' | 'category';
}

interface AllotmentSeatSource {
  courses: CourseSeatConfiguration[];
  vacancies: SeatVacancy[];
  holdersAtStart: Map<string, number>;
}

/**
 * Reserved quota pools arranged in seat allocation precedence order.
 * PWBD is processed first among reserved pools using general rank,
 * followed by other reservation categories using category rank.
 */
const RESERVED_QUOTA_POOL_DEFINITIONS: readonly QuotaPoolDefinition[] = [
  {
    quota: AllotmentQuotaType.PWBD,
    seatMatrixField: 'pwbdSeats',
    availableSeatsField: 'pwbdAvailable',
    allottedSeatsField: 'pwbdAllotted',
    rankingMethod: 'general',
  },
  {
    quota: AllotmentQuotaType.SC,
    seatMatrixField: 'scSeats',
    availableSeatsField: 'scAvailable',
    allottedSeatsField: 'scAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.ST,
    seatMatrixField: 'stSeats',
    availableSeatsField: 'stAvailable',
    allottedSeatsField: 'stAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.SEBC_ETB,
    seatMatrixField: 'sebcEtbSeats',
    availableSeatsField: 'sebcEtbAvailable',
    allottedSeatsField: 'sebcEtbAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.SEBC_MU,
    seatMatrixField: 'sebcMuSeats',
    availableSeatsField: 'sebcMuAvailable',
    allottedSeatsField: 'sebcMuAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.SEBC_OBH,
    seatMatrixField: 'sebcObhSeats',
    availableSeatsField: 'sebcObhAvailable',
    allottedSeatsField: 'sebcObhAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.SEBC_LC,
    seatMatrixField: 'sebcLcSeats',
    availableSeatsField: 'sebcLcAvailable',
    allottedSeatsField: 'sebcLcAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.SEBC_OBX,
    seatMatrixField: 'sebcObxSeats',
    availableSeatsField: 'sebcObxAvailable',
    allottedSeatsField: 'sebcObxAllotted',
    rankingMethod: 'category',
  },
  {
    quota: AllotmentQuotaType.EWS,
    seatMatrixField: 'ewsSeats',
    availableSeatsField: 'ewsAvailable',
    allottedSeatsField: 'ewsAllotted',
    rankingMethod: 'general',
  },
];

const MERIT_POOL_DEFINITION = {
  seatMatrixField: 'generalSeats',
  availableSeatsField: 'generalAvailable',
  allottedSeatsField: 'generalAllotted',
} as const;

/**
 * Maps reservation category codes to their corresponding allotment quotas.
 * Supports alternative category codes to maintain consistent quota mapping.
 */
const RESERVATION_CATEGORY_TO_QUOTA_MAP: Readonly<
  Partial<Record<string, AllotmentQuotaType>>
> = {
  SC: AllotmentQuotaType.SC,
  ST: AllotmentQuotaType.ST,

  // Ezhava, Thiyya and Billava
  ETB: AllotmentQuotaType.SEBC_ETB,
  EZHAVA: AllotmentQuotaType.SEBC_ETB,
  SEBC_ETB: AllotmentQuotaType.SEBC_ETB,

  // Muslim
  MU: AllotmentQuotaType.SEBC_MU,
  SEBC_MU: AllotmentQuotaType.SEBC_MU,
  MUSLIM: AllotmentQuotaType.SEBC_MU,
  SEBC_MUSLIM: AllotmentQuotaType.SEBC_MU,

  // Other Backward Hindu
  OBH: AllotmentQuotaType.SEBC_OBH,
  SEBC_OBH: AllotmentQuotaType.SEBC_OBH,

  // Latin Catholic
  LC: AllotmentQuotaType.SEBC_LC,
  SEBC_LC: AllotmentQuotaType.SEBC_LC,

  // Other Backward Christian
  OBX: AllotmentQuotaType.SEBC_OBX,
  SEBC_OBX: AllotmentQuotaType.SEBC_OBX,

  // Economically Weaker Sections
  EWS: AllotmentQuotaType.EWS,
};

/**
 * Category codes that do not provide category-based reservation eligibility.
 */
const NON_RESERVED_CATEGORY_CODES: ReadonlySet<string> = new Set([
  'GEN',
  'OTHERS',
  'GENERAL',
  'OC',
  'OPEN',
]);

/**
 * Database column references used to retrieve reservation category
 * information from the reservation category and rank list tables.
 */
const RESERVATION_CATEGORY_CODE_COLUMN = 'rc.code';

const GENERAL_RANK_LIST_CATEGORY_FK_COLUMN = 'grl.reservation_category_id';

const CATEGORY_RANK_LIST_CATEGORY_FK_COLUMN = 'crl.reservation_category_id';

/**
 * Allotment statuses that exclude applicants from participating
 * in subsequent allotment rounds.
 */
const EXCLUDED_ALLOTMENT_STATUSES: readonly AllotmentStatus[] = [
  AllotmentStatus.PERMANENT_ADMITTED,
  AllotmentStatus.WITHDRAWN,
  AllotmentStatus.ADMISSION_CANCELLED,
];

// ── Internal data structures ───────────────────────────────────────

/**
 * Represents an applicant's existing allotment held from
 * a previous allotment round.
 */
interface HeldAllotment {
  applicationId: string;
  allotmentId: string;
  cancelledOptionIds: string[];
  collegeVerifiedAt: Date | null;
  collegeVerifiedBy: string | null;
  recognitionReview: Allotment['recognitionReview'];
  verificationRemarks: string | null;
  decisionSubmittedAt: Date | null;
  collegeCourseId: string;
  applicantOptionId: string;
  preferenceNumber: number;
  allottedQuota: AllotmentQuotaType;
  convertedFromQuota: AllotmentQuotaType | null;
  indexMark: string;
  generalRank: number;
}

/**
 * Represents the preference and computed index mark
 * associated with an applicant's course option.
 */
interface ApplicantOptionMetadata {
  applicantOptionId: string;
  preferenceNumber: number;
  indexMark: string;
}

interface ApplicantRankRow {
  applicationId: string;
  collegeCourseId: string;
  indexTotal: string;
  categoryCode: string | null;
  optionId: string;
  priorityNumber: number;
}

interface GeneralRankRow extends ApplicantRankRow {
  rankGeneral: number;
  pwdStatus: boolean;
  ewsStatus: boolean;
}

interface CategoryRankRow extends ApplicantRankRow {
  categoryRank: number | null;
}

interface ApplicantReservationInfo {
  isPwbd: boolean;
  reservationQuota: AllotmentQuotaType | null;
}

interface AllotmentApplicantData {
  applicants: AllotmentApplicant[];
  ranks: Map<string, Map<string, RankEntry>>;
  meta: Map<string, ApplicantOptionMetadata>;
}

const createCompositeKey = (firstValue: string, secondValue: string): string =>
  `${firstValue}|${secondValue}`;

const toEngineQuota = (quota: AllotmentQuotaType): string =>
  quota === AllotmentQuotaType.OPEN_MERIT ? MERIT_QUOTA : quota;

const toAllotmentQuotaType = (engineQuota: string): AllotmentQuotaType =>
  engineQuota === MERIT_QUOTA
    ? AllotmentQuotaType.OPEN_MERIT
    : (engineQuota as AllotmentQuotaType);

const toNullableNumber = (value: unknown): number | null =>
  value === null || value === undefined ? null : Number(value);

@Injectable()
export class AllotmentClaudeEngineService {
  private readonly logger = new Logger(AllotmentClaudeEngineService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Executes an allotment round within a single database transaction.
   *
   * Trial rounds:
   * - Read seat capacity from SeatMatrix.
   * - Persist trial allotment records.
   *
   * Production rounds:
   * - Read available seats from SeatVacancy.
   * - Protect previously held allotments.
   * - Process new allotments and upgrades.
   * - Update seat vacancies.
   *
   * All database changes are rolled back if an error occurs.
   */

  async executeAllotment(
    roundId: string,
    academicYear: string,
  ): Promise<AllotmentEngineResult> {
    return this.dataSource.transaction(async (manager) => {
      await requireWindow(manager, WindowType.ALLOTMENT);
      // ── Validate and lock allotment round ─────────────────────

      const allotmentRound = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!allotmentRound) {
        throw new NotFoundException('Allotment round not found');
      }

      validateConversionSettings(allotmentRound);
      if (allotmentRound.roundType === RoundType.SPOT_ADMISSION) {
        requireClosedSpotWindow(allotmentRound);

      }
      const isTrialRound = allotmentRound.roundType === RoundType.TRIAL;
      const readyForTrial =
        isTrialRound && allotmentRound.status === RoundStatus.UPCOMING;
      if (
        !readyForTrial &&
        allotmentRound.status !== RoundStatus.VACANCY_PREPARED
      ) {
        throw new BadRequestException('Round is not ready for allotment.');
      }
      if (allotmentRound.roundType === RoundType.SUPPLEMENTARY) {
        const registration = await manager.findOne(SystemWindow,{
          where:{key:WindowType.SUPPLEMENTARY_REGISTRATION},
          lock:{mode:'pessimistic_read'},
        });
        if (windowOpen(registration))
          throw new BadRequestException('Close supplementary registration before running allotment');
      }
      await requireApprovedRankings(manager);
      const startTime = Date.now();

      this.logger.log(
        `Starting ${isTrialRound ? 'TRIAL' : 'PRODUCTION'} ` +
          `allotment for round ${allotmentRound.roundNumber}`,
      );

      // ── Load excluded applicants and held allotments ──────────

      const excludedApplicationIds = await this.loadExcludedApplicationIds(
        manager,
        allotmentRound.roundType,
      );

      const heldAllotments = isTrialRound
        ? new Map<string, HeldAllotment>()
        : await this.loadHeldAllotments(manager, allotmentRound);

      const spotChoices = allotmentRound.roundType === RoundType.SPOT_ADMISSION
        ? await confirmedSpotChoices(manager,roundId,academicYear)
        : undefined;
      const restrictedApplications = spotChoices ? new Set<string>() : await this.loadRestrictedSayApplications(manager,allotmentRound.roundType,academicYear);
      const pendingRequests = heldAllotments.size ? await manager.find(WithdrawalRequest, {
        where: { status: 'PENDING' },
        select: { id: true, applicationId: true, allotmentId: true },
      }) : [];
      const carriedRequests = pendingRequests.filter(request =>
        heldAllotments.get(request.applicationId)?.allotmentId === request.allotmentId
      );
      for (const request of carriedRequests) restrictedApplications.add(request.applicationId);
      for (const applicationId of restrictedApplications) {
        if (!heldAllotments.has(applicationId)) excludedApplicationIds.add(applicationId);
      }

      const seatSource = isTrialRound
        ? await this.loadSeatsFromSeatMatrix(manager, academicYear)
        : await this.loadSeatsFromVacancy(
            manager,
            allotmentRound,
            academicYear,
            heldAllotments,
          );

      // ── Prepare allotment engine input ───────────────────────

      const {
        applicants,
        ranks: applicantRanks,
        meta: applicantOptionMetadata,
      } = await this.loadApplicantsForAllotment(
        manager,
        excludedApplicationIds,
        heldAllotments,
        spotChoices,
      );

      // A later non-supplementary round must preserve an existing seat without offering an upgrade.
      for(const applicant of applicants){
        if(restrictedApplications.has(String(applicant.applicationId)) && applicant.previouslyAllottedCourseId!==null){
          applicant.preferredCollegeCourseIds=[applicant.previouslyAllottedCourseId];
        }
      }

      const configuredCourses = new Set(
        seatSource.courses.map((course) => course.collegeCourseId),
      );
      for (const courseId of applicantRanks.keys()) {
        if (!configuredCourses.has(courseId)) {
          throw new BadRequestException(
            'Missing published seat configuration for ' + courseId,
          );
        }
      }

      const conversionPolicies = hasConversionSettings(allotmentRound)
        ? await prepareConversion(
            manager,
            allotmentRound,
            seatSource.courses,
            applicants,
            academicYear,
          )
        : null;
      const allotmentEngineInput: AllotmentEngineInput = {
        courses: seatSource.courses,
        applicants,
        applicantRanks,
        protectPreviouslyAllottedApplicants: true,
      };

      // ── Execute and verify allotment ─────────────────────────

      const allotmentEngineOutput = runAllotment(allotmentEngineInput);

      const allotmentViolations = verifyAllotmentOutcome(
        allotmentEngineInput,
        allotmentEngineOutput,
      );

      if (allotmentViolations.length > 0) {
        throw new BadRequestException(
          `Allotment validation failed: ${allotmentViolations
            .slice(0, 5)
            .join('; ')}`,
        );
      }

      // ── Prepare allotment records ────────────────────────────

      const allotmentRecords: Partial<Allotment>[] = [];
      const relievedAllotmentIds: string[] = [];

      const allotmentResult: AllotmentEngineResult = {
        totalAllotted: 0,
        generalPhase: 0,
        categoryPhase: 0,
        retainedHolds: 0,
        upgrades: 0,
      };

      for (const applicantAllotment of allotmentEngineOutput.allotments) {
        const applicationId = String(applicantAllotment.applicationId);

        const collegeCourseId = String(applicantAllotment.collegeCourseId);

        const allottedQuota = toAllotmentQuotaType(
          applicantAllotment.convertedToQuota ??
            applicantAllotment.allottedQuota,
        );

        const heldAllotment = heldAllotments.get(applicationId);

        // Retain the previously held course.
        if (
          heldAllotment &&
          heldAllotment.collegeCourseId === collegeCourseId
        ) {
          allotmentRecords.push({
            roundId: allotmentRound.id,
            applicationId,
            collegeCourseId,
            applicantOptionId: heldAllotment.applicantOptionId,
            allottedPreferenceNumber: heldAllotment.preferenceNumber,
            allottedQuota: heldAllotment.convertedFromQuota
              ? heldAllotment.allottedQuota
              : allottedQuota,
            convertedFromQuota: heldAllotment.convertedFromQuota,
            indexMark: heldAllotment.indexMark,
            generalRank: heldAllotment.generalRank,
            cancelledOptionIds: heldAllotment.cancelledOptionIds,
            collegeVerifiedAt: heldAllotment.collegeVerifiedAt,
            collegeVerifiedBy: heldAllotment.collegeVerifiedBy,
            recognitionReview: heldAllotment.recognitionReview,
            verificationRemarks: heldAllotment.verificationRemarks,
            decisionSubmittedAt: heldAllotment.decisionSubmittedAt,
            status: AllotmentStatus.TEMPORARY_ADMITTED,
            isTrial: false,
          });

          allotmentResult.retainedHolds++;
          continue;
        }

        // Release the previous allotment when an upgrade occurs.
        if (heldAllotment) {
          relievedAllotmentIds.push(heldAllotment.allotmentId);
          allotmentResult.upgrades++;
        }

        const optionMetadata = applicantOptionMetadata.get(
          createCompositeKey(applicationId, collegeCourseId),
        );

        if (!optionMetadata) {
          throw new Error(
            `Missing option metadata for application ${applicationId} ` +
              `and course ${collegeCourseId}`,
          );
        }

        allotmentRecords.push({
          roundId: allotmentRound.id,
          applicationId,
          collegeCourseId,
          applicantOptionId: optionMetadata.applicantOptionId,
          cancelledOptionIds: heldAllotment?.cancelledOptionIds ?? [],
          allottedPreferenceNumber: optionMetadata.preferenceNumber,
          allottedQuota,
          convertedFromQuota: applicantAllotment.convertedToQuota
            ? toAllotmentQuotaType(applicantAllotment.allottedQuota)
            : null,
          indexMark: optionMetadata.indexMark,
          generalRank: (applicantAllotment.generalRank ??
            applicantAllotment.categoryRank) as number,
          status: AllotmentStatus.ALLOTTED,
          isTrial: isTrialRound,
        });

        allotmentResult.totalAllotted++;

        if (allottedQuota === AllotmentQuotaType.OPEN_MERIT) {
          allotmentResult.generalPhase++;
        } else {
          allotmentResult.categoryPhase++;
        }
      }

      // ── Persist allotment records ────────────────────────────

      const savedSeats = await manager.save(Allotment, allotmentRecords, {
        chunk: 1000,
      });

      // Keep one admission when a temporary seat is carried into a new round.
      if (!isTrialRound && heldAllotments.size) {
        const result = await manager.query(
          `UPDATE admissions a
           JOIN allotments nextSeat ON nextSeat.application_id=a.application_id AND nextSeat.round_id=?
           SET a.admitted_quota=nextSeat.allotted_quota, a.allotment_id=nextSeat.id
           WHERE a.admission_type='TEMPORARY' AND a.status IN ('ACTIVE','WITHDRAWAL_REQUESTED')
             AND nextSeat.college_course_id=a.college_course_id AND nextSeat.status='TEMPORARY_ADMITTED'
             AND nextSeat.is_trial=0`, [allotmentRound.id]);
        if (result.affectedRows !== allotmentResult.retainedHolds)
          throw new BadRequestException('Retained seats do not match temporary admissions');
      }

      if (carriedRequests.length) {
        const retainedSeats = new Map(savedSeats.map(seat => [seat.applicationId, seat]));
        for (const request of carriedRequests) {
          const retained = retainedSeats.get(request.applicationId);
          if (!retained?.id || retained.status !== AllotmentStatus.TEMPORARY_ADMITTED)
            throw new BadRequestException('Cannot move a pending withdrawal to a different seat');
          const result = await manager.update(WithdrawalRequest,
            { id: request.id, status: 'PENDING', allotmentId: request.allotmentId },
            { allotmentId: retained.id });
          if (!result.affected) throw new BadRequestException('Withdrawal changed during allotment');
        }
      }

      const updateBatchSize = 1000;

      for (
        let batchStartIndex = 0;
        batchStartIndex < relievedAllotmentIds.length;
        batchStartIndex += updateBatchSize
      ) {
        const allotmentIdBatch = relievedAllotmentIds.slice(
          batchStartIndex,
          batchStartIndex + updateBatchSize,
        );

        const released = await manager.update(Admission,
          { allotmentId: In(allotmentIdBatch), admissionType: AdmissionType.TEMPORARY, status: AdmissionStatus.ACTIVE },
          { status: AdmissionStatus.UPGRADED, endedAt: new Date() });
        if (released.affected !== allotmentIdBatch.length)
          throw new BadRequestException('Upgraded seats do not match temporary admissions');
        await manager.update(
          Allotment,
          { id: In(allotmentIdBatch) },
          { status: AllotmentStatus.UPGRADED_RELIEVED },
        );
      }

      // ── Update seat vacancies for production rounds ──────────

      if (!isTrialRound) {
        this.updateSeatVacanciesFromAllotment(
          seatSource.vacancies,
          seatSource.holdersAtStart,
          allotmentEngineOutput.courseSummaries,
        );

        if (conversionPolicies)
          recordConversions(
            allotmentRound,
            seatSource.vacancies,
            allotmentRecords,
            conversionPolicies,
          );
        await manager.save(SeatVacancy, seatSource.vacancies, {
          chunk: 200,
        });
      }

      // ── Update allotment round status ────────────────────────

      allotmentRound.status = RoundStatus.ALLOTMENT_PUBLISHED;

      await manager.save(AllotmentRound, allotmentRound);

      // ── Log execution summary ────────────────────────────────

      const executionDurationMs = Date.now() - startTime;

      this.logger.log(
        `Round ${allotmentRound.roundNumber} completed in ` +
          `${executionDurationMs} ms: ` +
          `${allotmentResult.totalAllotted} new allotments, ` +
          `${allotmentResult.generalPhase} merit, ` +
          `${allotmentResult.categoryPhase} reserved, ` +
          `${allotmentResult.retainedHolds} retained holds, ` +
          `${allotmentResult.upgrades} upgrades, ` +
          `${allotmentEngineOutput.unAllottedApplicationIds.length} unallotted, ` +
          `${allotmentEngineOutput.statistics.totalIterations} iterations`,
      );

      return allotmentResult;
    });
  }

  private async loadRestrictedSayApplications(manager:EntityManager,roundType:RoundType,academicYear:string){
    const records = await manager.find(ApplicantAcademic,{
      where:{levelType:AcademicLevel.HIGHER_SECONDARY,isSayExamination:true},
      select:{applicationId:true,passingMonthYear:true}
    });
    const admissionYear=academicYear.slice(0,4);
    return new Set(records.filter(record=>
      roundType!==RoundType.SUPPLEMENTARY || !record.passingMonthYear.endsWith('/'+admissionYear)
    ).map(record=>record.applicationId));
  }

  /**
   * Loads the application IDs of applicants who are excluded
   * from participating in subsequent allotment rounds.
   * Trial allotments are ignored.
   */
  private async loadExcludedApplicationIds(
    manager: EntityManager,
    roundType: RoundType,
  ): Promise<Set<string>> {
    const statuses = [...EXCLUDED_ALLOTMENT_STATUSES];
    if (
      roundType === RoundType.SECOND_ALLOTMENT ||
      roundType === RoundType.THIRD_ALLOTMENT ||
      roundType === RoundType.SPECIAL_SC_ST
    ) {
      statuses.push(AllotmentStatus.CANCELLED_NON_REPORTING);
    }
    const excludedApplicants = await manager
      .createQueryBuilder(Allotment, 'allotment')
      .select('DISTINCT allotment.application_id', 'applicationId')
      .where(
        `(allotment.status IN (:...statuses)
        OR (allotment.status = :rejected AND allotment.reconsideration_requested_at IS NULL)
        OR EXISTS (SELECT 1 FROM defect_memos memo
          WHERE memo.application_id = allotment.application_id AND memo.status <> 'VERIFIED_CLEARED'))`,
        {
          statuses,
          rejected: AllotmentStatus.REJECTED_VERIFICATION,
        },
      )
      .andWhere('allotment.is_trial = false')
      .getRawMany<{ applicationId: string }>();

    return new Set(
      excludedApplicants.map((applicant) => String(applicant.applicationId)),
    );
  }

  /**
   * Loads temporarily admitted allotments from the previous
   * production allotment round.
   *
   * First allotment rounds do not have previously held seats.
   */
  private async loadHeldAllotments(
    manager: EntityManager,
    allotmentRound: AllotmentRound,
  ): Promise<Map<string, HeldAllotment>> {
    const heldAllotments = new Map<string, HeldAllotment>();

    if (allotmentRound.roundType === RoundType.FIRST_ALLOTMENT) {
      return heldAllotments;
    }

    const previousAllotmentRound = await manager.findOne(AllotmentRound, {
      where: {
        roundNumber: allotmentRound.roundNumber - 1,
      },
    });

    if (
      !previousAllotmentRound ||
      previousAllotmentRound.roundType === RoundType.TRIAL ||
      ![RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED].includes(
        previousAllotmentRound.status,
      )
    ) {
      throw new BadRequestException(
        'Previous regular round reporting must be closed.',
      );
    }

    const temporarilyAdmittedAllotments = await manager.find(Allotment, {
      where: {
        roundId: previousAllotmentRound.id,
        status: AllotmentStatus.TEMPORARY_ADMITTED,
        isTrial: false,
      },
    });

    for (const allotment of temporarilyAdmittedAllotments) {
      const applicationId = String(allotment.applicationId);

      heldAllotments.set(applicationId, {
        applicationId,
        allotmentId: allotment.id,
        cancelledOptionIds: allotment.cancelledOptionIds ?? [],
        collegeVerifiedAt: allotment.collegeVerifiedAt,
        collegeVerifiedBy: allotment.collegeVerifiedBy,
        recognitionReview: allotment.recognitionReview,
        verificationRemarks: allotment.verificationRemarks,
        decisionSubmittedAt: allotment.decisionSubmittedAt,
        collegeCourseId: String(allotment.collegeCourseId),
        applicantOptionId: allotment.applicantOptionId,
        preferenceNumber: allotment.allottedPreferenceNumber,
        allottedQuota: allotment.allottedQuota,
        convertedFromQuota: allotment.convertedFromQuota,
        indexMark: allotment.indexMark,
        generalRank: allotment.generalRank,
      });
    }

    return heldAllotments;
  }

  /**
   * Loads course seat configurations from the seat matrix
   * for trial allotment rounds.
   *
   * Trial allotments use the total seat capacity rather than
   * the available seats from SeatVacancy.
   */
  private async loadSeatsFromSeatMatrix(
    manager: EntityManager,
    academicYear: string,
  ): Promise<AllotmentSeatSource> {
    const seatMatrices = await manager.find(SeatMatrix, {
      where: { academicYear, status: SeatMatrixStatus.PUBLISHED },
    });

    if (seatMatrices.length === 0) {
      throw new BadRequestException(`No seat matrix found for ${academicYear}`);
    }

    const courseSeatConfigurations: CourseSeatConfiguration[] =
      seatMatrices.map((seatMatrix) => {
        const seatMatrixFields = seatMatrix as unknown as NumericFields;

        return {
          collegeCourseId: String(seatMatrix.collegeCourseId),

          meritSeatCapacity:
            seatMatrixFields[MERIT_POOL_DEFINITION.seatMatrixField] ?? 0,

          reservedSeatPools: RESERVED_QUOTA_POOL_DEFINITIONS.map(
            (poolDefinition): ReservedSeatPool => ({
              quota: poolDefinition.quota,
              seatCapacity:
                seatMatrixFields[poolDefinition.seatMatrixField] ?? 0,
              rankingMethod: poolDefinition.rankingMethod,
            }),
          ),
        };
      });

    return {
      courses: courseSeatConfigurations,
      vacancies: [] as SeatVacancy[],
      holdersAtStart: new Map<string, number>(),
    };
  }

  /**
   * Loads course seat configurations from prepared seat vacancies
   * for a production allotment round.
   *
   * Effective seat capacity = available seats + previously held seats.
   *
   * Previously allotted applicants participate in the current round,
   * so their held seats must be included in the engine's seat capacity.
   */
  private async loadSeatsFromVacancy(
    manager: EntityManager,
    allotmentRound: AllotmentRound,
    academicYear: string,
    heldAllotments: Map<string, HeldAllotment>,
  ): Promise<AllotmentSeatSource> {
    const seatVacancies = await manager.find(SeatVacancy, {
      where: {
        roundId: allotmentRound.id,
        academicYear,
      },
    });

    if (seatVacancies.length === 0) {
      throw new BadRequestException(
        `No vacancies prepared for round ${allotmentRound.roundNumber}. ` +
          `Run prepareVacanciesForRound first.`,
      );
    }

    // Count previously held seats for each course and quota.
    // Composite key: collegeCourseId|engineQuota
    const heldSeatCountsByCourseAndQuota = new Map<string, number>();

    for (const heldAllotment of heldAllotments.values()) {
      const courseQuotaKey = createCompositeKey(
        heldAllotment.collegeCourseId,
        toEngineQuota(getSeatQuota(heldAllotment)),
      );

      const existingHeldSeatCount =
        heldSeatCountsByCourseAndQuota.get(courseQuotaKey) ?? 0;

      heldSeatCountsByCourseAndQuota.set(
        courseQuotaKey,
        existingHeldSeatCount + 1,
      );
    }

    // Build the seat configurations required by the allotment engine.
    const courseSeatConfigurations: CourseSeatConfiguration[] =
      seatVacancies.map((seatVacancy) => {
        const seatVacancyFields = seatVacancy as unknown as NumericFields;

        const collegeCourseId = String(seatVacancy.collegeCourseId);

        return {
          collegeCourseId,

          meritSeatCapacity:
            (seatVacancyFields[MERIT_POOL_DEFINITION.availableSeatsField] ??
              0) +
            (heldSeatCountsByCourseAndQuota.get(
              createCompositeKey(collegeCourseId, MERIT_QUOTA),
            ) ?? 0),

          reservedSeatPools: RESERVED_QUOTA_POOL_DEFINITIONS.map(
            (poolDefinition): ReservedSeatPool => ({
              quota: poolDefinition.quota,

              seatCapacity:
                (seatVacancyFields[poolDefinition.availableSeatsField] ?? 0) +
                (heldSeatCountsByCourseAndQuota.get(
                  createCompositeKey(collegeCourseId, poolDefinition.quota),
                ) ?? 0),

              rankingMethod: poolDefinition.rankingMethod,
            }),
          ),
        };
      });

    return {
      courses: courseSeatConfigurations,
      vacancies: seatVacancies,
      holdersAtStart: heldSeatCountsByCourseAndQuota,
    };
  }

  /**
   * Loads applicants, course-specific ranks, reservation eligibility
   * and active course preferences required by the allotment engine.
   *
   * Uses bulk queries to avoid per-applicant database queries.
   */

  private async loadApplicantsForAllotment(
    manager: EntityManager,
    excludedApplicationIds: Set<string>,
    heldAllotments: Map<string, HeldAllotment>,
    spotChoices?: Set<string>,
  ): Promise<AllotmentApplicantData> {
    const buildActiveOptionJoinCondition = (rankListAlias: string) =>
      `ao.application_id = ${rankListAlias}.application_id
     AND ao.college_course_id = ${rankListAlias}.college_course_id
     AND ao.is_active = true AND ao.deleted_at IS NULL`;

    // ── Load general rank list entries ─────────────────────────

    const generalQuery = manager
      .createQueryBuilder(GeneralRankList, 'grl')
      .innerJoin(ApplicantOption, 'ao', buildActiveOptionJoinCondition('grl'))
      .leftJoin(
        ReservationCategory,
        'rc',
        `rc.id = ${GENERAL_RANK_LIST_CATEGORY_FK_COLUMN}`,
      )
      .select([
        'grl.application_id as applicationId',
        'grl.college_course_id as collegeCourseId',
        'grl.rank_general as rankGeneral',
        'grl.index_total as indexTotal',
        'grl.pwd_status as pwdStatus',
        'grl.ews_status as ewsStatus',
        `${RESERVATION_CATEGORY_CODE_COLUMN} as categoryCode`,
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      ;
    if(spotChoices)generalQuery.innerJoin('grl.rankListRun','approvedGeneral',"approvedGeneral.status = 'completed' AND approvedGeneral.approvedBy IS NOT NULL");
    const generalRankRows=await generalQuery.getRawMany<GeneralRankRow>();

    // ── Load category rank list entries ────────────────────────

    const categoryQuery = manager
      .createQueryBuilder(CategoryRankList, 'crl')
      .innerJoin(ApplicantOption, 'ao', buildActiveOptionJoinCondition('crl'))
      .leftJoin(
        ReservationCategory,
        'rc',
        `rc.id = ${CATEGORY_RANK_LIST_CATEGORY_FK_COLUMN}`,
      )
      .select([
        'crl.application_id as applicationId',
        'crl.college_course_id as collegeCourseId',
        'crl.category_rank as categoryRank',
        'crl.index_total as indexTotal',
        `${RESERVATION_CATEGORY_CODE_COLUMN} as categoryCode`,
        'ao.id as optionId',
        'ao.priority_number as priorityNumber',
      ])
      ;
    if(spotChoices)categoryQuery.innerJoin('crl.categoryRankListRun','approvedCategory',"approvedCategory.status = 'completed' AND approvedCategory.approvedBy IS NOT NULL");
    const categoryRankRows=await categoryQuery.getRawMany<CategoryRankRow>();

    // ── Initialize applicant data structures ───────────────────

    const applicantRanks = new Map<string, Map<string, RankEntry>>();

    const applicantOptionMetadata = new Map<string, ApplicantOptionMetadata>();

    // applicationId -> collegeCourseId -> preferenceNumber
    const coursePreferencesByApplicationId = new Map<
      string,
      Map<string, number>
    >();

    const reservationInfoByApplicationId = new Map<
      string,
      ApplicantReservationInfo
    >();

    const unmappedReservationCategoryCodes = new Set<string>();

    // ── Retrieve or initialize an applicant's course rank ──────

    const getOrCreateRankEntry = (
      collegeCourseId: string,
      applicationId: string,
    ): RankEntry => {
      if (!applicantRanks.has(collegeCourseId)) {
        applicantRanks.set(collegeCourseId, new Map());
      }

      const courseApplicantRanks = applicantRanks.get(collegeCourseId)!;

      if (!courseApplicantRanks.has(applicationId)) {
        courseApplicantRanks.set(applicationId, {
          generalRank: null,
          categoryRank: null,
        });
      }

      return courseApplicantRanks.get(applicationId)!;
    };

    // ── Register applicant preferences and reservation data ────

    const registerApplicantCourseData = (
      applicationId: string,
      collegeCourseId: string,
      rankRow: ApplicantRankRow,
    ): ApplicantReservationInfo => {
      const preferenceNumber = Number(rankRow.priorityNumber);

      if (!coursePreferencesByApplicationId.has(applicationId)) {
        coursePreferencesByApplicationId.set(applicationId, new Map());
      }

      coursePreferencesByApplicationId
        .get(applicationId)!
        .set(collegeCourseId, preferenceNumber);

      const applicantCourseKey = createCompositeKey(
        applicationId,
        collegeCourseId,
      );

      if (!applicantOptionMetadata.has(applicantCourseKey)) {
        applicantOptionMetadata.set(applicantCourseKey, {
          applicantOptionId: String(rankRow.optionId),
          preferenceNumber,
          indexMark: String(rankRow.indexTotal),
        });
      }

      const reservationInfo = reservationInfoByApplicationId.get(
        applicationId,
      ) ?? {
        isPwbd: false,
        reservationQuota: null,
      };

      const reservationCategoryCode = String(
        rankRow.categoryCode ?? '',
      ).toUpperCase();

      if (
        reservationCategoryCode &&
        !NON_RESERVED_CATEGORY_CODES.has(reservationCategoryCode)
      ) {
        const reservationQuota =
          RESERVATION_CATEGORY_TO_QUOTA_MAP[reservationCategoryCode];

        if (reservationQuota) {
          reservationInfo.reservationQuota = reservationQuota;
        } else {
          unmappedReservationCategoryCodes.add(reservationCategoryCode);
        }
      }

      reservationInfoByApplicationId.set(applicationId, reservationInfo);

      return reservationInfo;
    };

    // ── Process general rank list entries ──────────────────────

    for (const generalRankRow of generalRankRows) {
      const applicationId = String(generalRankRow.applicationId);

      if (excludedApplicationIds.has(applicationId)) {
        continue;
      }

      const collegeCourseId = String(generalRankRow.collegeCourseId);
      if (spotChoices && !spotChoices.has(applicationId + ':' + collegeCourseId) &&
          heldAllotments.get(applicationId)?.collegeCourseId !== collegeCourseId) continue;

      const reservationInfo = registerApplicantCourseData(
        applicationId,
        collegeCourseId,
        generalRankRow,
      );

      if (
        Number(generalRankRow.ewsStatus) === 1 &&
        !reservationInfo.reservationQuota
      ) {
        reservationInfo.reservationQuota = AllotmentQuotaType.EWS;
      }
      if (Number(generalRankRow.pwdStatus) === 1) {
        reservationInfo.isPwbd = true;
      }

      const applicantCourseRank = getOrCreateRankEntry(
        collegeCourseId,
        applicationId,
      );

      applicantCourseRank.generalRank = Number(generalRankRow.rankGeneral);

      const applicantCourseKey = createCompositeKey(
        applicationId,
        collegeCourseId,
      );

      // Prefer the general rank list's index mark.
      applicantOptionMetadata.get(applicantCourseKey)!.indexMark = String(
        generalRankRow.indexTotal,
      );
    }

    // ── Process category rank list entries ─────────────────────

    for (const categoryRankRow of categoryRankRows) {
      const applicationId = String(categoryRankRow.applicationId);

      if (excludedApplicationIds.has(applicationId)) {
        continue;
      }

      const collegeCourseId = String(categoryRankRow.collegeCourseId);
      if (spotChoices && !spotChoices.has(applicationId + ':' + collegeCourseId) &&
          heldAllotments.get(applicationId)?.collegeCourseId !== collegeCourseId) continue;

      registerApplicantCourseData(
        applicationId,
        collegeCourseId,
        categoryRankRow,
      );

      const applicantCourseRank = getOrCreateRankEntry(
        collegeCourseId,
        applicationId,
      );

      applicantCourseRank.categoryRank = toNullableNumber(
        categoryRankRow.categoryRank,
      );
    }

    // ── Validate reservation category mappings ─────────────────

    if (unmappedReservationCategoryCodes.size > 0) {
      throw new BadRequestException(
        `Reservation categories without a seat pool mapping: ` +
          [...unmappedReservationCategoryCodes].join(', '),
      );
    }

    // ── Build allotment engine applicants ──────────────────────

    const allotmentApplicants: AllotmentApplicant[] = [];

    for (const [
      applicationId,
      coursePreferences,
    ] of coursePreferencesByApplicationId) {
      const held = heldAllotments.get(applicationId);
      const previouslyAllottedCourseId = held?.collegeCourseId ?? null;
      if (held && !coursePreferences.has(held.collegeCourseId)) {
        throw new BadRequestException(
          'Held option missing from approved rankings for ' + applicationId,
        );
      }
      const preferredCollegeCourseIds = [...coursePreferences.entries()]
        .filter(([courseId]) => {
          const option = applicantOptionMetadata.get(
            createCompositeKey(applicationId, courseId),
          );
          return (
            option &&
            !held?.cancelledOptionIds?.includes(option.applicantOptionId)
          );
        })
        .sort(
          (firstPreference, secondPreference) =>
            firstPreference[1] - secondPreference[1],
        )
        .map(([collegeCourseId]) => collegeCourseId);

      // Preserve the previously held course in the preference list.
      const reservationInfo =
        reservationInfoByApplicationId.get(applicationId)!;

      const eligibleQuotas: string[] = [];

      if (reservationInfo.isPwbd) {
        eligibleQuotas.push(AllotmentQuotaType.PWBD);
      }

      if (reservationInfo.reservationQuota) {
        eligibleQuotas.push(reservationInfo.reservationQuota);
      }

      allotmentApplicants.push({
        applicationId,
        eligibleQuotas,
        preferredCollegeCourseIds,
        previouslyAllottedCourseId,
        holdsConvertedSeat: !!held?.convertedFromQuota,
        previouslyAllottedQuota: held
          ? toEngineQuota(getSeatQuota(held))
          : undefined,
      });
    }

    // ── Validate previously held applicants ────────────────────
    const participatingApplicationIds = new Set(
      allotmentApplicants.map((applicant) => applicant.applicationId),
    );

    const missingHeldApplicationIds = [...heldAllotments.keys()].filter(
      (applicationId) => !participatingApplicationIds.has(applicationId),
    );

    if (missingHeldApplicationIds.length > 0) {
      throw new BadRequestException(
        `${missingHeldApplicationIds.length} held applicant(s) ` +
          `are missing from the rank lists ` +
          `(e.g. ${missingHeldApplicationIds[0]})`,
      );
    }

    return {
      applicants: allotmentApplicants,
      ranks: applicantRanks,
      meta: applicantOptionMetadata,
    };
  }

  /**
   * Updates seat availability and allotted seat counts based
   * on the allotment engine's course summaries.
   *
   * Updated available seats =
   *   initial available seats + previously held seats - filled seats
   *
   * Updated allotted seats =
   *   initial allotted seats - previously held seats + filled seats
   *
   * Filled seats include both retained and newly allotted applicants.
   */

  private updateSeatVacanciesFromAllotment(
    seatVacancies: SeatVacancy[],
    heldSeatCountsByCourseAndQuota: Map<string, number>,
    courseSummaries: CourseAllotmentSummary[],
  ): void {
    const poolDefinitions = [
      {
        quota: MERIT_QUOTA as string,
        availableSeatsField:
          MERIT_POOL_DEFINITION.availableSeatsField as string,
        allottedSeatsField: MERIT_POOL_DEFINITION.allottedSeatsField as string,
      },
      ...RESERVED_QUOTA_POOL_DEFINITIONS.map((pool) => ({
        quota: pool.quota as string,
        availableSeatsField: pool.availableSeatsField,
        allottedSeatsField: pool.allottedSeatsField,
      })),
    ];

    // Step 1: filled seats per course and quota.
    const filledSeatCountsByCourseAndQuota = new Map<string, number>();
    for (const courseSummary of courseSummaries) {
      filledSeatCountsByCourseAndQuota.set(
        createCompositeKey(
          String(courseSummary.collegeCourseId),
          courseSummary.quota,
        ),
        courseSummary.filledSeats,
      );
    }

    // Guard: a held seat without a summary row would be released by mistake (filled = 0).
    const handledQuotas = new Set(poolDefinitions.map((pool) => pool.quota));
    for (const courseQuotaKey of heldSeatCountsByCourseAndQuota.keys()) {
      const quota = courseQuotaKey.split('|')[1];
      if (
        !handledQuotas.has(quota) ||
        !filledSeatCountsByCourseAndQuota.has(courseQuotaKey)
      ) {
        throw new Error(
          `Engine returned no summary for held seats of ${courseQuotaKey}`,
        );
      }
    }

    // Step 2: update every vacancy once.
    for (const seatVacancy of seatVacancies) {
      const seatVacancyFields = seatVacancy as unknown as NumericFields;
      const collegeCourseId = String(seatVacancy.collegeCourseId);

      for (const pool of poolDefinitions) {
        const courseQuotaKey = createCompositeKey(collegeCourseId, pool.quota);
        const heldSeats =
          heldSeatCountsByCourseAndQuota.get(courseQuotaKey) ?? 0;
        const filledSeats =
          filledSeatCountsByCourseAndQuota.get(courseQuotaKey) ?? 0;

        if (heldSeats > seatVacancyFields[pool.allottedSeatsField]) {
          throw new BadRequestException(
            'Held seats exceed recorded allotments for ' + courseQuotaKey,
          );
        }
        const available =
          (seatVacancyFields[pool.availableSeatsField] ?? 0) +
          heldSeats -
          filledSeats;
        const allotted =
          (seatVacancyFields[pool.allottedSeatsField] ?? 0) -
          heldSeats +
          filledSeats;

        if (available < 0 || allotted < 0) {
          throw new Error(
            `Seat counters would become negative for ${courseQuotaKey}`,
          );
        }
        seatVacancyFields[pool.availableSeatsField] = available;
        seatVacancyFields[pool.allottedSeatsField] = allotted;
      }

      let capAvailable = 0;
      let physicalAvailable = 0;
      for (const pair of QUOTA_COLUMN_PAIRS) {
        const available = Number(seatVacancyFields[pair.availCol] ?? 0);
        physicalAvailable += available;
        if (pair.isCap) capAvailable += available;
      }
      seatVacancy.totalCapAvailable = capAvailable;
      seatVacancy.totalPhysicalAvailable = physicalAvailable;
    }
  }
}
