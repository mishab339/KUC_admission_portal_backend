import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, Not } from 'typeorm';
import { Admission, AdmissionStatus } from '../entities/admission.entity';
import { lockAdmissionAccount } from './record-admission';
import { AllotmentRound, RoundStatus, RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import {
  loadApplicationDocuments,
  requireCompleteDocuments,
} from '@/modules/applications/services/application-checklist';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { buildStudentEvaluationContext } from '@/modules/rules/context/student-evaluation-context';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import {
  Allotment,
  AllotmentQuotaType,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import {
  CollegeQuota,
  CollegeQuotaEntry,
  CollegeQuotaList,
} from '../entities/college-quota-list.entity';
import { CollegeSelectionDto } from '../dto/college-quota.dto';
import { admissionsAreClosed, requireOpenAdmissions } from './admission-closure';
import {
  lockReportingRound,
  requireSeatReportingWindow,
} from './reporting-window';

export function requireCollegeClaim(
  quota: string,
  offering: CollegeCourse,
  profile: { isKeralite?: boolean },
  reservation: {
    isEligibleForCommunityReservation: boolean;
    isCategoryClaimRejected: boolean;
    casteId: number;
    isSportsQuota: boolean;
  },
) {
  if (
    quota === CollegeQuota.COMMUNITY &&
    (!profile.isKeralite ||
      !reservation.isEligibleForCommunityReservation ||
      reservation.isCategoryClaimRejected ||
      !offering.college.managingCommunityCasteIds?.includes(
        reservation.casteId,
      ))
  )
    throw new BadRequestException(
      'The applicant does not qualify for this managing community',
    );
  if (quota === CollegeQuota.SPORTS && !reservation.isSportsQuota)
    throw new BadRequestException('A sports quota claim is required');
}

export async function recheckCollegeClaim(
  manager: EntityManager,
  allotment: Allotment,
) {
  if (
    allotment.allottedQuota !== AllotmentQuotaType.COMMUNITY &&
    allotment.allottedQuota !== AllotmentQuotaType.SPORTS
  )
    return;
  const offering = await manager.findOne(CollegeCourse, {
    where: { id: allotment.collegeCourseId },
    relations: { college: true },
  });
  if (!offering) throw new ConflictException('College programme not found');
  const records = await loadApplicationDocuments(
    manager,
    allotment.applicationId,
  );
  requireCompleteDocuments(records);
  requireCollegeClaim(
    allotment.allottedQuota,
    offering,
    records.profile,
    records.reservation,
  );
}

export function compareCommunityMerit(
  first: CollegeQuotaEntry,
  second: CollegeQuotaEntry,
) {
  return (
    second.indexMark - first.indexMark ||
    second.subjectMark - first.subjectMark ||
    second.englishMark - first.englishMark ||
    first.dateOfBirth.localeCompare(second.dateOfBirth) ||
    first.applicationNumber.localeCompare(second.applicationNumber)
  );
}

export interface QuotaOfferRound {
  id: string;
  roundNumber: number;
  status: RoundStatus;
  startsAt: Date | null;
  endsAt: Date | null;
  sanctioned: number;
  available: number;
  allotted: number;
  physicalAvailable: number;
  availableApplicationIds: string[];
}

const sanctionedColumns = {
  MANAGEMENT: 'managementSeats',
  COMMUNITY: 'communitySeats',
  SPORTS: 'sportsSeats',
} as const;

const seatColumns = {
  MANAGEMENT: ['managementAvailable', 'managementAllotted'],
  COMMUNITY: ['communityAvailable', 'communityAllotted'],
  SPORTS: ['sportsAvailable', 'sportsAllotted'],
} as const;

@Injectable()
export class CollegeQuotaService {
  constructor(private readonly database: DataSource) {}

  private async offering(
    manager: EntityManager,
    collegeCourseId: string,
    userId: string,
    quota: CollegeQuota,
  ) {
    const offering = await manager.findOne(CollegeCourse, {
      where: { id: collegeCourseId, isActive: true },
      relations: { college: { district: true }, course: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!userId || !offering || offering.college.userId !== userId)
      throw new ForbiddenException();
    if (
      !offering.college.isActive ||
      !offering.college.isAdmissionOpen ||
      !offering.course.isActive ||
      !offering.course.isAdmissionOpen
    )
      throw new ConflictException('College or programme admissions are closed');
    if (
      quota === CollegeQuota.COMMUNITY &&
      (offering.college.collegeCategory !== CollegeCategory.AIDED ||
        offering.category !== CourseCategory.AIDED)
    )
      throw new BadRequestException(
        'Community seats require an aided programme in an aided college',
      );
    if (
      quota === CollegeQuota.MANAGEMENT &&
      offering.college.collegeCategory === CollegeCategory.GOVERNMENT
    )
      throw new BadRequestException(
        'No management quota in government colleges',
      );
    return offering;
  }

  private async evaluate(
    manager: EntityManager,
    offering: CollegeCourse,
    quota: CollegeQuota,
    applicationNumber: string,
    rules: GlobalRuleSet,
    deadline?: Date,
  ): Promise<CollegeQuotaEntry> {
    const application = await manager.findOne(Application, {
      where: { applicationNumber, applicationType: ApplicationType.UG },
      lock: { mode: 'pessimistic_read' },
    });
    if (
      !application?.submittedAt ||
      !application.isLocked ||
      !application.isApplicationFeePaid ||
      (![ApplicationStatus.SUBMITTED, ApplicationStatus.VERIFIED].includes(
        application.status,
      ) &&
        !(
          quota === CollegeQuota.MANAGEMENT &&
          application.status === ApplicationStatus.MANAGEMENT_SUBMITTED
        ))
    )
      throw new BadRequestException(
        'A completed, paid application is required for this route: ' +
          applicationNumber,
      );
    if (
      quota !== CollegeQuota.MANAGEMENT &&
      (!deadline || application.submittedAt > deadline)
    )
      throw new BadRequestException(
        'Community and sports applications must meet the registration deadline',
      );
    const records = await loadApplicationDocuments(manager, application.id);
    requireCompleteDocuments(records);
    const { profile, academic, reservation } = records;
    requireCollegeClaim(quota, offering, profile, reservation);
    const context = buildStudentEvaluationContext(
      application.id,
      academic,
      reservation,
      profile,
    );
    const result = IndexCalculationService.evaluateLoadedOption(
      offering.courseId,
      offering.collegeId,
      offering.course,
      offering.college,
      rules,
      context,
      'COLLEGE',
    );
    if (!result || !Number.isFinite(result.finalIndexMark))
      throw new BadRequestException(
        'Programme eligibility failed for ' + applicationNumber,
      );
    return {
      applicationId: application.id,
      applicationNumber,
      indexMark: result.finalIndexMark,
      subjectMark: result.tieSubjectMark ?? 0,
      englishMark: academic.normalizedEnglishMark ?? 0,
      dateOfBirth: new Date(profile.dateOfBirth).toISOString().slice(0, 10),
      rank: 0,
    };
  }

  private async criteria(manager: EntityManager) {
    const sets = await manager.find(GlobalRuleSet, {
      where: { isActive: true },
      relations: { rules: true },
    });
    if (sets.length !== 1)
      throw new ConflictException('Configure one active rule set');
    const registration = await manager.findOneBy(SystemWindow, {
      key: WindowType.APPLICATION_REGISTRATION,
    });
    return { rules: sets[0], deadline: registration?.endsAt };
  }

  private view(list: CollegeQuotaList) {
    return {
      ...list,
      entries: list.entries.map(
        ({
          applicationNumber,
          applicationId,
          indexMark,
          rank,
          offeredRoundId,
          declinedAt,
        }) => ({
          applicationNumber,
          applicationId,
          indexMark,
          rank,
          offeredRoundId,
          declinedAt,
        }),
      ),
    };
  }

  async publish(
    collegeCourseId: string,
    quota: CollegeQuota,
    userId: string,
    dto: CollegeSelectionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const offering = await this.offering(
        manager,
        collegeCourseId,
        userId,
        quota,
      );
      const previous = await manager.findOne(CollegeQuotaList, {
        where: { collegeCourseId, quota },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        previous?.entries.some((entry) => entry.offeredRoundId) &&
        quota !== CollegeQuota.MANAGEMENT
      )
        throw new ConflictException(
          'Cannot replace a merit list after offers start',
        );
      if (
        !dto.documentsChecked ||
        new Set(dto.applicationNumbers).size !== dto.applicationNumbers.length
      )
        throw new BadRequestException(
          'Confirm the submitted printouts and remove duplicates',
        );
      const { rules, deadline } = await this.criteria(manager);
      const entries: CollegeQuotaEntry[] =
        previous?.entries.filter(
          (entry) => entry.offeredRoundId || entry.declinedAt,
        ) ?? [];
      for (const number of [...dto.applicationNumbers].sort()) {
        if (entries.some((entry) => entry.applicationNumber === number))
          continue;
        entries.push(
          await this.evaluate(
            manager,
            offering,
            quota,
            number,
            rules,
            deadline,
          ),
        );
      }
      if (quota === CollegeQuota.COMMUNITY) entries.sort(compareCommunityMerit);
      else
        entries.sort(
          (a, b) =>
            dto.applicationNumbers.indexOf(a.applicationNumber) -
            dto.applicationNumbers.indexOf(b.applicationNumber),
        );
      entries.forEach((entry, index) => (entry.rank = index + 1));
      const publishedAt = new Date();
      const list = manager.create(CollegeQuotaList, {
        id: previous?.id,
        collegeCourseId,
        quota,
        entries,
        recordedBy: userId,
        selectionReference: dto.selectionReference,
        publishedAt,
        finalizedAt: quota === CollegeQuota.SPORTS ? null : publishedAt,
      });
      return this.view(await manager.save(CollegeQuotaList, list));
    });
  }

  async read(
    collegeCourseId: string,
    quota: CollegeQuota,
    userId: string,
    finalize = false,
  ) {
    return this.database.transaction(async (manager) => {
      if (finalize) await requireOpenAdmissions(manager);
      await this.offering(manager, collegeCourseId, userId, quota);
      const list = await manager.findOne(CollegeQuotaList, {
        where: { collegeCourseId, quota },
        lock: { mode: 'pessimistic_write' },
      });
      if (!list) throw new NotFoundException('No college selection recorded');
      if (finalize && !list.finalizedAt) {
        if (Date.now() - list.publishedAt.getTime() < 3 * 24 * 60 * 60 * 1000)
          throw new ConflictException(
            'Allow at least three days for sports list objections',
          );
        list.finalizedAt = new Date();
        await manager.save(CollegeQuotaList, list);
      }
      return this.view(list);
    });
  }

  async studentLists(userId: string, applicationId: string) {
    const manager = this.database.manager;
    if (
      !userId ||
      !(await manager.existsBy(Application, { id: applicationId, userId }))
    )
      throw new ForbiddenException();
    const lists = await manager
      .createQueryBuilder(CollegeQuotaList, 'selection')
      .where('JSON_CONTAINS(selection.entries, :candidate)', {
        candidate: JSON.stringify({ applicationId }),
      })
      .getMany();
    return lists.flatMap((list) => {
      const entry = list.entries.find(
        (candidate) => candidate.applicationId === applicationId,
      );
      return entry
        ? [
            {
              id: list.id,
              quota: list.quota,
              collegeCourseId: list.collegeCourseId,
              rank: entry.rank,
              publishedAt: list.publishedAt,
              finalizedAt: list.finalizedAt,
              offeredRoundId: entry.offeredRoundId,
              declinedAt: entry.declinedAt,
            },
          ]
        : [];
    });
  }

  async decline(userId: string, applicationId: string, listId: string) {
    return this.database.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      if (
        !userId ||
        !(await manager.existsBy(Application, { id: applicationId, userId }))
      )
        throw new ForbiddenException();
      const list = await manager.findOne(CollegeQuotaList, {
        where: { id: listId },
        lock: { mode: 'pessimistic_write' },
      });
      const entry = list?.entries.find(
        (item) => item.applicationId === applicationId,
      );
      if (
        !list?.finalizedAt ||
        !entry ||
        entry.offeredRoundId ||
        entry.declinedAt
      )
        throw new ConflictException('Only pending selections can be declined');
      entry.declinedAt = new Date().toISOString();
      await manager.save(CollegeQuotaList, list);
      return { declinedAt: entry.declinedAt };
    });
  }

  private async availableCandidates(
    manager: EntityManager,
    list: CollegeQuotaList,
    roundId: string,
  ) {
    const waiting = list.entries.filter(entry => !entry.offeredRoundId && !entry.declinedAt);
    if (!waiting.length) return [];

    // Even a cancelled seat occupies the unique application/round key.
    const candidates = await manager.createQueryBuilder(Application, 'candidate')
      .leftJoin(Allotment, 'seat',
        'seat.applicationId = candidate.id AND (seat.roundId = :roundId OR ' +
        '(seat.isTrial = false AND seat.status IN (:...occupied)))', {
          roundId,
          occupied: [AllotmentStatus.ALLOTTED, AllotmentStatus.TEMPORARY_ADMITTED,
            AllotmentStatus.PERMANENT_ADMITTED],
        })
      .leftJoin(Admission, 'admission',
        'admission.userId = candidate.userId AND admission.status IN (:...active)', {
          active: [AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED],
        })
      .where('candidate.id IN (:...ids)', { ids: waiting.map(entry => entry.applicationId) })
      .andWhere('seat.id IS NULL AND admission.id IS NULL')
      .select('candidate.id', 'id')
      .getRawMany<{ id: string }>();
    const available = new Set(candidates.map(candidate => candidate.id));
    return waiting.filter(entry => available.has(entry.applicationId));
  }

  async offerRounds(collegeCourseId: string, quota: CollegeQuota, userId: string) {
    return this.database.transaction(async manager => {
      if (await admissionsAreClosed(manager)) return [];
      await this.offering(manager, collegeCourseId, userId, quota);
      const list = await manager.findOneBy(CollegeQuotaList, { collegeCourseId, quota });
      if (!list?.finalizedAt) return [];
      const latest = await manager.findOne(AllotmentRound, {
        where: { roundType: Not(RoundType.TRIAL) },
        order: { roundNumber: 'DESC' },
        select: { id: true },
      });
      if (!latest) return [];
      const vacancies = await manager.find(SeatVacancy, {
        where: [
          { collegeCourseId, round: { status: RoundStatus.REPORTING_OPEN, roundType: Not(RoundType.TRIAL) } },
          { collegeCourseId, roundId: latest.id, round: { status: In([RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED]) } },
        ],
        relations: { round: true, seatMatrix: true },
        order: { round: { roundNumber: 'DESC' } },
      });
      const [available, allotted] = seatColumns[quota];
      const rounds: QuotaOfferRound[] = [];
      for (const vacancy of vacancies) {
        const round = vacancy.round;
        let window: Awaited<ReturnType<typeof requireSeatReportingWindow>>;
        try {
          window = await requireSeatReportingWindow(manager, round, AllotmentQuotaType[quota]);
        } catch (error) {
          if (error instanceof BadRequestException || error instanceof ForbiddenException) continue;
          throw error;
        }
        const candidates = await this.availableCandidates(manager, list, round.id);
        rounds.push({
          id: round.id,
          roundNumber: round.roundNumber,
          status: round.status,
          ...window,
          sanctioned: vacancy.seatMatrix[sanctionedColumns[quota]],
          available: vacancy[available],
          allotted: vacancy[allotted],
          physicalAvailable: vacancy.totalPhysicalAvailable,
          availableApplicationIds: candidates.map(entry => entry.applicationId),
        });
      }
      return rounds;
    });
  }

  async offer(
    collegeCourseId: string,
    quota: CollegeQuota,
    userId: string,
    roundId: string,
    applicationId: string,
  ) {
    return this.database.transaction('READ COMMITTED', async (manager) => {
      await requireOpenAdmissions(manager);
      await requireSeatReportingWindow(
        manager,
        await lockReportingRound(manager, roundId),
        AllotmentQuotaType[quota],
      );
      const offering = await this.offering(
        manager,
        collegeCourseId,
        userId,
        quota,
      );
      const list = await manager.findOne(CollegeQuotaList, {
        where: { collegeCourseId, quota },
        lock: { mode: 'pessimistic_write' },
      });
      if (!list?.finalizedAt)
        throw new ConflictException('Finalize the selection list first');
      const entry = list.entries.find(
        (item) => item.applicationId === applicationId,
      );
      if (!entry || entry.offeredRoundId || entry.declinedAt)
        throw new ConflictException('Applicant is not waiting on this list');
      const vacancy = await manager.findOne(SeatVacancy, {
        where: { collegeCourseId, roundId },
        lock: { mode: 'pessimistic_write' },
      });
      const [available, allotted] = seatColumns[quota];
      if (
        !vacancy ||
        !(vacancy[available] > 0) ||
        !(vacancy.totalPhysicalAvailable > 0)
      )
        throw new ConflictException('No vacancy for this quota');
      const { rules, deadline } = await this.criteria(manager);
      const application = await manager.findOneOrFail(Application, {
        where: { id: applicationId },
        select: { userId: true },
      });
      // Serialize with admission confirmation across all applications of this account.
      await lockAdmissionAccount(manager, application.userId);
      const candidates = await this.availableCandidates(manager, list, roundId);
      if (!candidates.some(candidate => candidate.applicationId === applicationId))
        throw new ConflictException('Candidate already has an admission, a seat or a record in this round');
      if (quota !== CollegeQuota.MANAGEMENT && candidates[0]?.applicationId !== applicationId)
        throw new ConflictException('Offer the next available candidate in merit order');
      const current = await this.evaluate(
        manager,
        offering,
        quota,
        entry.applicationNumber,
        rules,
        deadline,
      );
      if (
        current.applicationId !== applicationId ||
        (quota === CollegeQuota.COMMUNITY &&
          compareCommunityMerit(entry, current) !== 0)
      )
        throw new ConflictException(
          'Candidate details changed. Review the merit list',
        );
      vacancy[available]--;
      vacancy[allotted]++;
      vacancy.totalPhysicalAvailable--;
      vacancy.lastUpdatedBy = userId;
      await manager.save(SeatVacancy, vacancy);
      entry.offeredRoundId = roundId;
      await manager.save(CollegeQuotaList, list);
      const seat = manager.create(Allotment, {
        roundId,
        applicationId,
        collegeCourseId,
        allottedQuota: AllotmentQuotaType[quota],
        allottedPreferenceNumber: 0,
        generalRank: entry.rank,
        indexMark: current.indexMark.toFixed(2),
        isTrial: false,
        status: AllotmentStatus.ALLOTTED,
      });
      return manager.save(Allotment, seat);
    });
  }
}
