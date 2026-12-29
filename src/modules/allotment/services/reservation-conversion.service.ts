import { eligibleForCommunityClaim, isOecCommunity } from '@/modules/reservation/services/reservation-eligibility';
import { normalizedCreamyLayer } from '@/modules/reservation/entities/applicant-reservation.entity';
import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { Caste } from '@/modules/reservation/entities/caste.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '../entities/allotment-round.entity';
import {
  Allotment,
  AllotmentQuotaType as Quota,
} from '../entities/allotment.gemini.entity';
import {
  MERIT_QUOTA,
  selectStandardSeats,
  type AllotmentApplicant,
  type CourseSeatConfiguration,
  type RankedApplicant,
  type SeatSelection,
} from '../engine/allotment.claude.engine';

const scheduledQuotas = [Quota.SC, Quota.ST];
const sebcQuotas = [
  Quota.SEBC_ETB,
  Quota.SEBC_MU,
  Quota.SEBC_LC,
  Quota.SEBC_OBX,
  Quota.SEBC_OBH,
];

type RoundSettings = Pick<
  AllotmentRound,
  'roundType' | 'notificationReference'
> &
  Partial<
    Pick<
      AllotmentRound,
      | 'enableScStInterchange'
      | 'enableSebcRedistribution'
      | 'enableReservationConversion'
    >
  >;

export function hasConversionSettings(round: Partial<RoundSettings>) {
  return (
    round.roundType === RoundType.SPECIAL_SC_ST ||
    !!(
      round.enableScStInterchange ||
      round.enableSebcRedistribution ||
      round.enableReservationConversion
    )
  );
}

export function validateConversionSettings(round: Partial<RoundSettings>) {
  if (!round.roundType || !Object.values(RoundType).includes(round.roundType))
    throw new BadRequestException('Select a supported allotment round type');
  if (!hasConversionSettings(round)) return;
  if (
    round.roundType === RoundType.TRIAL ||
    round.roundType === RoundType.SPOT_ADMISSION
  )
    throw new BadRequestException(
      'Conversion is unavailable for trial and spot rounds',
    );
  if (
    round.enableReservationConversion &&
    round.roundType !== RoundType.SUPPLEMENTARY
  )
    throw new BadRequestException(
      'Final reservation conversion requires a supplementary round',
    );
  if (round.roundType === RoundType.SPECIAL_SC_ST) {
    if (!round.notificationReference?.trim())
      throw new BadRequestException(
        'Record the university SC/ST notice reference first',
      );
    if (round.enableSebcRedistribution)
      throw new BadRequestException(
        'The special round is for SC/ST candidates only',
      );
  }
}

interface ConversionPolicy {
  specialOnly: boolean;
  scheduled: boolean;
  sebc: boolean;
  final: boolean;
  specialRoundRequired?: boolean;
  managingCommunityCasteIds?: number[];
}

export function conversionPolicy(
  round: AllotmentRound,
  offering: CollegeCourse,
): ConversionPolicy {
  const { college, category } = offering;
  const government = college.collegeCategory === CollegeCategory.GOVERNMENT;
  const aided = college.collegeCategory === CollegeCategory.AIDED;
  const supported =
    category !== CourseCategory.UNAIDED && (government || aided);
  const minority =
    aided &&
    college.communityCategory === CollegeCommunityCategory.BACKWARD_MINORITY;
  return {
    specialOnly: round.roundType === RoundType.SPECIAL_SC_ST,
    scheduled:
      supported &&
      (round.roundType === RoundType.SPECIAL_SC_ST ||
        round.enableScStInterchange ||
        round.enableReservationConversion),
    sebc:
      supported &&
      government &&
      (round.enableSebcRedistribution || round.enableReservationConversion),
    final: round.enableReservationConversion && supported,
    managingCommunityCasteIds: minority
      ? (college.managingCommunityCasteIds ?? [])
      : undefined,
  };
}

// Called for each proposal batch and again by the existing stability check.
// The original pool is charged exactly once. A conversion records who received it.
export function selectConversionSeats(
  course: CourseSeatConfiguration,
  proposals: readonly RankedApplicant[],
  policy: ConversionPolicy,
) {
  const remaining = new Map(
    course.reservedSeatPools.map((pool) => [pool.quota, pool.seatCapacity]),
  );
  remaining.set(MERIT_QUOTA, course.meritSeatCapacity);
  const acceptedApplicants: SeatSelection[] = [];
  const waiting = new Set(proposals);
  function accept(
    candidate: RankedApplicant,
    source: string,
    destination?: string,
  ) {
    const count = remaining.get(source) ?? 0;
    if (count <= 0)
      throw new BadRequestException(
        'Insufficient capacity for held quota ' + source,
      );
    remaining.set(source, count - 1);
    waiting.delete(candidate);
    acceptedApplicants.push({
      selectedApplicant: candidate,
      allottedQuota: source,
      convertedToQuota: destination,
    });
  }
  if (policy.specialOnly) {
    for (const candidate of proposals) {
      if (candidate.isPreviouslyAllottedApplicant) {
        accept(
          candidate,
          candidate.applicantState.applicant.previouslyAllottedQuota!,
        );
      }
    }
  } else {
    // Use the regular merit and quota winners before considering leftover seats.
    const normal = selectStandardSeats(course, proposals, true);
    for (const winner of normal.acceptedApplicants)
      accept(winner.selectedApplicant, winner.allottedQuota);
  }
  const ranked = [...waiting]
    .filter((candidate) => candidate.generalRank !== null)
    .sort((first, second) => first.generalRank! - second.generalRank!);
  function fill(
    sources: string[],
    eligible: (applicant: AllotmentApplicant) => string | undefined,
  ) {
    for (const candidate of ranked) {
      const source = sources.find((quota) => (remaining.get(quota) ?? 0) > 0);
      if (!source) break;
      if (!waiting.has(candidate)) continue;
      const destination = eligible(candidate.applicantState.applicant);
      if (destination)
        accept(
          candidate,
          source,
          destination === source ? undefined : destination,
        );
    }
  }
  const eligibleFor = (quota: string) => (applicant: AllotmentApplicant) =>
    applicant.eligibleQuotas.includes(quota) ? quota : undefined;
  const eligibleSebc = (applicant: AllotmentApplicant) =>
    sebcQuotas.find((quota) => applicant.eligibleQuotas.includes(quota));

  if (policy.scheduled) {
    if (policy.specialOnly)
      for (const quota of scheduledQuotas) fill([quota], eligibleFor(quota));
    fill([Quota.SC], eligibleFor(Quota.ST));
    fill([Quota.ST], eligibleFor(Quota.SC));
  }
  if (policy.sebc) {
    fill(sebcQuotas, eligibleSebc);
  }
  if (policy.final && !policy.specialRoundRequired) {
    if (policy.managingCommunityCasteIds) {
      fill(scheduledQuotas, (applicant) =>
        applicant.communityCasteId &&
        policy.managingCommunityCasteIds?.includes(applicant.communityCasteId)
          ? Quota.MANAGING_COMMUNITY
          : undefined,
      );
    }
    fill(scheduledQuotas, (applicant) =>
      applicant.isOec ? Quota.OEC : undefined,
    );
    fill(scheduledQuotas, eligibleSebc);
    fill(scheduledQuotas, () => Quota.OPEN_MERIT);
  }
  if (policy.final && policy.sebc) fill(sebcQuotas, () => Quota.OPEN_MERIT);
  return { acceptedApplicants, rejectedApplicants: [...waiting] };
}

export async function prepareConversion(
  manager: EntityManager,
  round: AllotmentRound,
  courses: CourseSeatConfiguration[],
  applicants: AllotmentApplicant[],
  academicYear: string,
) {
  validateConversionSettings(round);
  const specialCompleted =
    round.enableReservationConversion &&
    (await manager
      .createQueryBuilder(AllotmentRound, 'special')
      .innerJoin(SeatVacancy, 'vacancy', 'vacancy.roundId = special.id')
      .where('special.roundType = :type', { type: RoundType.SPECIAL_SC_ST })
      .andWhere('special.roundNumber < :number', { number: round.roundNumber })
      .andWhere('special.status IN (:...statuses)', {
        statuses: [RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
      })
      .andWhere("TRIM(special.notificationReference) <> ''")
      .andWhere('vacancy.academicYear = :academicYear', { academicYear })
      .getExists());
  const offerings = await manager.find(CollegeCourse, {
    where: { id: In(courses.map((course) => String(course.collegeCourseId))) },
    select: {
      id: true,
      category: true,
      college: {
        id: true,
        collegeCategory: true,
        communityCategory: true,
        managingCommunityCasteIds: true,
      },
    },
    relations: { college: true },
  });
  const policies = new Map(
    offerings.map((offering) => [
      offering.id,
      conversionPolicy(round, offering),
    ]),
  );
  const managingCasteIds = new Set<number>();
  for (const course of courses) {
    const policy = policies.get(String(course.collegeCourseId));
    if (!policy)
      throw new BadRequestException('Missing college course configuration');
    const scheduledCapacity = course.reservedSeatPools.reduce(
      (total, pool) =>
        scheduledQuotas.some((quota) => quota === pool.quota)
          ? total + pool.seatCapacity
          : total,
      0,
    );
    if (policy.final && scheduledCapacity > 0) {
      policy.specialRoundRequired = !specialCompleted;
      if (!policy.specialRoundRequired && policy.managingCommunityCasteIds) {
        if (!policy.managingCommunityCasteIds.length)
          throw new BadRequestException(
            'Configure the managing community for course ' +
              course.collegeCourseId,
          );
        policy.managingCommunityCasteIds.forEach((id) =>
          managingCasteIds.add(id),
        );
      }
    }
    course.selectConversionSeats = (proposals) =>
      selectConversionSeats(course, proposals, policy);
  }
  if (managingCasteIds.size) {
    const active = await manager.countBy(Caste, {
      id: In([...managingCasteIds]),
      isActive: true,
    });
    if (active !== managingCasteIds.size)
      throw new BadRequestException('Invalid managing community caste IDs');
  }
  if (specialCompleted) {
    for (let start = 0; start < applicants.length; start += 2000) {
      const batch = applicants.slice(start, start + 2000);
      const claims = await manager.find(ApplicantReservation, {
        where: {
          applicationId: In(
            batch.map((applicant) => String(applicant.applicationId)),
          ),
        },
        select: {
          applicationId: true,
          categoryId: true,
          religionId: true,
          casteId: true,
          isOec: true,
          isEligibleForCommunityReservation: true,
          isCategoryClaimRejected: true,
          creamyLayerCategory: true,
          category: { id: true, isActive: true, religionId: true },
          caste: { id: true, isActive: true, name: true, categoryId: true, religionId: true },
          religion: { id: true, isActive: true },
          application: {
            id: true,
            applicantProfile: {
              id: true, isKeralite: true, district: { id: true, districtName: true },
            },
          },
        },
        relations: {
          category: true, caste: true, religion: true,
          application: { applicantProfile: { district: true } },
        },
      });
      const byApplication = new Map(
        claims.map((claim) => [claim.applicationId, claim]),
      );
      for (const applicant of batch) {
        const claim = byApplication.get(String(applicant.applicationId));
        if (!claim)
          throw new BadRequestException(
            'Missing applicant reservation details',
          );
        const profile = claim.application?.applicantProfile;
        const eligible = eligibleForCommunityClaim(claim, profile);
        applicant.isOec = eligible && claim.isOec &&
          normalizedCreamyLayer(claim.creamyLayerCategory) === 'non_creamy' &&
          isOecCommunity(claim.caste.name, profile.district?.districtName);
        if (eligible && claim.isEligibleForCommunityReservation)
          applicant.communityCasteId = claim.casteId;
      }
    }
  }
  return policies;
}

const convertibleColumns = [
  [Quota.SC, 'scAvailable', 'scAllotted'],
  [Quota.ST, 'stAvailable', 'stAllotted'],
  [Quota.SEBC_ETB, 'sebcEtbAvailable', 'sebcEtbAllotted'],
  [Quota.SEBC_MU, 'sebcMuAvailable', 'sebcMuAllotted'],
  [Quota.SEBC_LC, 'sebcLcAvailable', 'sebcLcAllotted'],
  [Quota.SEBC_OBX, 'sebcObxAvailable', 'sebcObxAllotted'],
  [Quota.SEBC_OBH, 'sebcObhAvailable', 'sebcObhAllotted'],
] as const;

export function recordConversions(
  round: AllotmentRound,
  vacancies: SeatVacancy[],
  records: Partial<Allotment>[],
  policies: Map<string, ConversionPolicy>,
) {
  const byCourse = new Map(vacancies.map((row) => [row.collegeCourseId, row]));
  const convertedAt = new Date().toISOString();
  function log(
    row: SeatVacancy,
    fromQuota: Quota,
    toQuota: Quota,
    count: number,
  ) {
    const entries = (row.conversionLog ??= []);
    const existing = entries.find(
      (entry) =>
        entry.round === round.roundNumber &&
        entry.fromQuota === fromQuota &&
        entry.toQuota === toQuota,
    );
    if (existing) existing.seatsConverted += count;
    else
      entries.push({
        round: round.roundNumber,
        fromQuota,
        toQuota,
        seatsConverted: count,
        reason: round.roundType,
        convertedAt,
      });
  }
  for (const record of records) {
    if (!record.convertedFromQuota || record.status !== 'ALLOTTED') continue;
    const row = byCourse.get(record.collegeCourseId!)!;
    const source = record.convertedFromQuota;
    log(row, source, record.allottedQuota!, 1);
    if (record.allottedQuota === Quota.OPEN_MERIT) {
      const column = convertibleColumns.find(([quota]) => quota === source);
      if (!column || row[column[2]] < 1)
        throw new BadRequestException('Invalid open merit conversion count');
      row[column[2]]--;
      row.generalAllotted++;
    }
  }
  for (const row of vacancies) {
    const policy = policies.get(row.collegeCourseId);
    if (!policy?.final) continue;
    if (
      policy.specialRoundRequired &&
      (row.scAvailable > 0 || row.stAvailable > 0)
    ) {
      throw new BadRequestException(
        'SC/ST vacancies remain. Complete the notified special allotment before final conversion.',
      );
    }
    for (const [quota, available] of convertibleColumns) {
      if (quota !== Quota.SC && quota !== Quota.ST && !policy.sebc) continue;
      const count = row[available];
      if (!count) continue;
      log(row, quota, Quota.OPEN_MERIT, count);
      row.generalAvailable += count;
      row[available] = 0;
    }
  }
}
