/**
 * Pure allotment engine: no database, no framework, no clock, no randomness.
 *
 * Student-proposing deferred acceptance. Every applicant proposes down their own
 * option list; every course keeps its best candidates by its own rankings and
 * rejects the rest. The result is stable (no applicant and course would both
 * prefer each other to what they got), applicant-optimal, and independent of the
 * order of the input.
 *
 * Seat pools of a course, filled in this precedence order:
 *   1. MERIT        everybody with a general rank competes, by general rank
 *   2. reserved[]   in the order given (e.g. PWBD, SC, ST, SEBC_*, EWS). An
 *                   applicant may use a pool only if it is in their `quotas`;
 *                   each pool ranks by the general or the category rank.
 * A candidate who makes MERIT never consumes a reserved seat.
 *
 * Hold: an applicant holding a seat from the previous round only proposes to
 * options better than the held one, and (with protectHeld) outranks everybody at
 * the held course, so a held seat cannot be lost. A seat released by an upgrade
 * cascades to other applicants inside the same run.
 */

export const MERIT_QUOTA = 'MERIT';

export type Id = string | number;

export interface ReservedSeatPool {
  quota: string;
  seatCapacity: number;
  rankingMethod: 'general' | 'category';
}

export interface CourseSeatConfiguration {
  collegeCourseId: Id;
  meritSeatCapacity: number;
  selectConversionSeats?: (
    proposals: readonly RankedApplicant[],
  ) => CourseSelection;
  /** Reserved pools in precedence order. */
  reservedSeatPools: readonly ReservedSeatPool[];
}

export interface AllotmentApplicant {
  applicationId: Id;
  /** Reserved pools this applicant may claim, e.g. ['PWBD', 'SC']. */
  eligibleQuotas: readonly string[];
  /** Active options, best preference first. */
  preferredCollegeCourseIds: readonly Id[];
  /** Course held from the previous round, if any. */
  previouslyAllottedCourseId: Id | null;
  previouslyAllottedQuota?: string;
  holdsConvertedSeat?: boolean;
  communityCasteId?: number;
  isOec?: boolean;
}

export interface RankEntry {
  /** Null = not on the general list of this course (cannot use MERIT or general-ranked pools). */
  generalRank: number | null;
  /** Null = not on the category list of this course. */
  categoryRank: number | null;
}

export interface AllotmentEngineInput {
  courses: readonly CourseSeatConfiguration[];
  applicants: readonly AllotmentApplicant[];
  /** ranks.get(collegeCourseId).get(applicationId). Absent = not eligible. */
  applicantRanks: ReadonlyMap<Id, ReadonlyMap<Id, RankEntry>>;
  /** Held applicants outrank everybody at the held course. Default true. */
  protectPreviouslyAllottedApplicants?: boolean;
}

export interface ApplicantAllotment {
  applicationId: Id;
  collegeCourseId: Id;
  /** MERIT or the quota of the pool that was used. */
  allottedQuota: string;
  convertedToQuota?: string;
  generalRank: number | null;
  categoryRank: number | null;
}

export interface CourseAllotmentSummary {
  collegeCourseId: Id;
  quota: string;
  seatCapacity: number;
  filledSeats: number;
  /** Rank of the last admitted candidate in that pool (closing rank). */
  closingRank: number | null;
}

export interface AllotmentEngineOutput {
  allotments: ApplicantAllotment[];
  unAllottedApplicationIds: Id[];
  courseSummaries: CourseAllotmentSummary[];
  anomalies: string[];
  statistics: { totalIterations: number; totalProposals: number };
}

export class EngineInputError extends Error {}

interface ApplicantOption {
  collegeCourseId: Id;
}
interface ApplicantProposalState {
  applicant: AllotmentApplicant;
  availableCourseOptions: ApplicantOption[];
  nextOptionIndex: number;
}
export interface RankedApplicant {
  applicantState: ApplicantProposalState;
  generalRank: number | null;
  categoryRank: number | null;
  isPreviouslyAllottedApplicant: boolean;
}
export interface SeatSelection {
  selectedApplicant: RankedApplicant;
  allottedQuota: string;
  convertedToQuota?: string;
}

const compareIds = (first: Id, second: Id) =>
  first < second ? -1 : first > second ? 1 : 0;

function sortApplicantByRank(
  applicants: RankedApplicant[],
  quota: string,
  getRank: (applicant: RankedApplicant) => number,
  protectPreviouslyAllottedApplicants: boolean,
): RankedApplicant[] {
  // A held reserved seat gives no priority in open merit.
  const holdsThisPool = (candidate: RankedApplicant) => {
    const heldQuota =
      candidate.applicantState.applicant.previouslyAllottedQuota;
    return (
      candidate.isPreviouslyAllottedApplicant &&
      (heldQuota === undefined || heldQuota === quota)
    );
  };
  return applicants.sort((firstApplicant, secondApplicant) => {
    if (
      protectPreviouslyAllottedApplicants &&
      holdsThisPool(firstApplicant) !== holdsThisPool(secondApplicant)
    ) {
      return holdsThisPool(firstApplicant) ? -1 : 1;
    }

    // Compare applicants by their respective ranks.
    const rankDifference = getRank(firstApplicant) - getRank(secondApplicant);

    if (rankDifference !== 0) {
      return rankDifference;
    }

    // Use application ID as a deterministic tie-breaker.
    return compareIds(
      firstApplicant.applicantState.applicant.applicationId,
      secondApplicant.applicantState.applicant.applicationId,
    );
  });
}

/**
 * Determines which applicants a course accepts into its available seat pools.
 *
 * Seat allocation precedence:
 * 1. MERIT seats
 * 2. Reserved seat pools in their configured order
 */

export interface CourseSelection {
  acceptedApplicants: SeatSelection[];
  rejectedApplicants: RankedApplicant[];
}

export function selectApplicantsForCourse(
  courseSeatConfiguration: CourseSeatConfiguration,
  proposingApplicants: readonly RankedApplicant[],
  protectPreviouslyAllottedApplicants: boolean,
): {
  acceptedApplicants: SeatSelection[];
  rejectedApplicants: RankedApplicant[];
} {
  if (courseSeatConfiguration.selectConversionSeats) {
    return courseSeatConfiguration.selectConversionSeats(proposingApplicants);
  }
  return selectStandardSeats(
    courseSeatConfiguration,
    proposingApplicants,
    protectPreviouslyAllottedApplicants,
  );
}

export function selectStandardSeats(
  courseSeatConfiguration: CourseSeatConfiguration,
  proposingApplicants: readonly RankedApplicant[],
  protectPreviouslyAllottedApplicants: boolean,
): CourseSelection {
  const acceptedApplicants: SeatSelection[] = [];
  let remainingApplicants = [...proposingApplicants];
  // A retained converted seat occupies its source pool even when the holder
  // belongs to a different community.
  const protectedCounts = new Map<string, number>();
  if (protectPreviouslyAllottedApplicants) {
    remainingApplicants = remainingApplicants.filter((candidate) => {
      const applicant = candidate.applicantState.applicant;
      const quota = applicant.previouslyAllottedQuota;
      if (
        !candidate.isPreviouslyAllottedApplicant ||
        !applicant.holdsConvertedSeat ||
        !quota
      )
        return true;
      acceptedApplicants.push({
        selectedApplicant: candidate,
        allottedQuota: quota,
      });
      protectedCounts.set(quota, (protectedCounts.get(quota) ?? 0) + 1);
      return false;
    });
  }

  const allocateSeatsFromPool = (
    eligibleApplicants: RankedApplicant[],
    quota: string,
    seatCapacity: number,
    getRank: (applicant: RankedApplicant) => number,
  ): void => {
    const selectedApplicants = sortApplicantByRank(
      eligibleApplicants,
      quota,
      getRank,
      protectPreviouslyAllottedApplicants,
    ).slice(0, Math.max(seatCapacity - (protectedCounts.get(quota) ?? 0), 0));

    const selectedApplicantSet = new Set(selectedApplicants);

    for (const selectedApplicant of selectedApplicants) {
      acceptedApplicants.push({
        selectedApplicant,
        allottedQuota: quota,
      });
    }

    remainingApplicants = remainingApplicants.filter(
      (applicant) => !selectedApplicantSet.has(applicant),
    );
  };

  // Step 1: Allocate merit seats.
  const meritEligibleApplicants = remainingApplicants.filter(
    (applicant) => applicant.generalRank !== null,
  );

  allocateSeatsFromPool(
    meritEligibleApplicants,
    MERIT_QUOTA,
    courseSeatConfiguration.meritSeatCapacity,
    (applicant) => applicant.generalRank as number,
  );

  // Step 2: Allocate reserved seats in configured precedence order.
  for (const reservedSeatPool of courseSeatConfiguration.reservedSeatPools) {
    if (reservedSeatPool.seatCapacity <= 0) {
      continue;
    }
    const getApplicantRank =
      reservedSeatPool.rankingMethod === 'general'
        ? (applicant: RankedApplicant) => applicant.generalRank
        : (applicant: RankedApplicant) => applicant.categoryRank;

    const eligibleApplicants = remainingApplicants.filter(
      (applicant) =>
        applicant.applicantState.applicant.eligibleQuotas.includes(
          reservedSeatPool.quota,
        ) && getApplicantRank(applicant) !== null,
    );

    allocateSeatsFromPool(
      eligibleApplicants,
      reservedSeatPool.quota,
      reservedSeatPool.seatCapacity,
      (applicant) => getApplicantRank(applicant) as number,
    );
  }
  return {
    acceptedApplicants,
    rejectedApplicants: remainingApplicants,
  };
}

function buildApplicantProposalStates(
  allotmentEngineInput: AllotmentEngineInput,
): ApplicantProposalState[] {
  const availableCourseIds = new Set<Id>(
    allotmentEngineInput.courses.map((course) => course.collegeCourseId),
  );

  return allotmentEngineInput.applicants.map((applicant) => {
    // Remove duplicate course preferences while preserving their order.
    const uniquePreferredCourseIds = [
      ...new Set(applicant.preferredCollegeCourseIds),
    ];

    let eligiblePreferenceCount = uniquePreferredCourseIds.length;

    // If the applicant already holds a seat, consider only preferences
    // up to and including the previously allotted course.
    if (applicant.previouslyAllottedCourseId !== null) {
      const previouslyAllottedCourseIndex = uniquePreferredCourseIds.indexOf(
        applicant.previouslyAllottedCourseId,
      );

      if (previouslyAllottedCourseIndex < 0) {
        throw new EngineInputError(
          `Application ${applicant.applicationId} holds course ${applicant.previouslyAllottedCourseId} which is not in its options`,
        );
      }

      eligiblePreferenceCount = previouslyAllottedCourseIndex + 1;
    }

    const validCourseOptions: ApplicantOption[] = [];

    // Keep only courses that exist and for which the applicant has a rank.
    for (const collegeCourseId of uniquePreferredCourseIds.slice(
      0,
      eligiblePreferenceCount,
    )) {
      const applicantHasCourseRank = allotmentEngineInput.applicantRanks
        .get(collegeCourseId)
        ?.has(applicant.applicationId);

      if (availableCourseIds.has(collegeCourseId) && applicantHasCourseRank) {
        validCourseOptions.push({ collegeCourseId });
      }
    }

    return {
      applicant,
      availableCourseOptions: validCourseOptions,
      nextOptionIndex: 0,
    };
  });
}

function createRankedApplicant(
  applicantProposalState: ApplicantProposalState,
  allotmentEngineInput: AllotmentEngineInput,
): RankedApplicant {
  const proposedCollegeCourseId =
    applicantProposalState.availableCourseOptions[
      applicantProposalState.nextOptionIndex
    ].collegeCourseId;

  const applicantCourseRank = allotmentEngineInput.applicantRanks
    .get(proposedCollegeCourseId)!
    .get(applicantProposalState.applicant.applicationId)!;

  return {
    applicantState: applicantProposalState,
    generalRank: applicantCourseRank.generalRank,
    categoryRank: applicantCourseRank.categoryRank,
    isPreviouslyAllottedApplicant:
      applicantProposalState.applicant.previouslyAllottedCourseId ===
      proposedCollegeCourseId,
  };
}

export function runAllotment(
  allotmentEngineInput: AllotmentEngineInput,
): AllotmentEngineOutput {
  const protectPreviouslyAllottedApplicants =
    allotmentEngineInput.protectPreviouslyAllottedApplicants ?? true;

  const courseConfigurationById = new Map<Id, CourseSeatConfiguration>(
    allotmentEngineInput.courses.map((course) => [
      course.collegeCourseId,
      course,
    ]),
  );

  const applicantProposalStates =
    buildApplicantProposalStates(allotmentEngineInput);

  // Stores the applicants tentatively selected by each course.
  const tentativelyAcceptedApplicantsByCourse = new Map<Id, SeatSelection[]>();

  // Applicants without valid course preferences cannot make proposals.
  const exhaustedApplicants: ApplicantProposalState[] =
    applicantProposalStates.filter(
      (applicantState) => applicantState.availableCourseOptions.length === 0,
    );

  let applicantsAvailableToPropose = applicantProposalStates.filter(
    (applicantState) => applicantState.availableCourseOptions.length > 0,
  );

  let totalIterations = 0;
  let totalProposals = 0;

  // Continue until no applicant has another course to propose to.
  while (applicantsAvailableToPropose.length > 0) {
    totalIterations++;

    // Group incoming applicants by their proposed course.
    const incomingApplicantsByCourse = new Map<Id, RankedApplicant[]>();

    for (const applicantState of applicantsAvailableToPropose) {
      const proposedCollegeCourseId =
        applicantState.availableCourseOptions[applicantState.nextOptionIndex]
          .collegeCourseId;

      const incomingApplicants =
        incomingApplicantsByCourse.get(proposedCollegeCourseId) ?? [];

      incomingApplicants.push(
        createRankedApplicant(applicantState, allotmentEngineInput),
      );

      incomingApplicantsByCourse.set(
        proposedCollegeCourseId,
        incomingApplicants,
      );

      totalProposals++;
    }

    const applicantsAvailableForNextIteration: ApplicantProposalState[] = [];
    // Each course evaluates its existing selections and new proposals.
    for (const [
      collegeCourseId,
      incomingApplicants,
    ] of incomingApplicantsByCourse) {
      const previouslyAcceptedApplicants = (
        tentativelyAcceptedApplicantsByCourse.get(collegeCourseId) ?? []
      ).map((selection) => selection.selectedApplicant);

      const allProposingApplicants = [
        ...previouslyAcceptedApplicants,
        ...incomingApplicants,
      ];

      const courseSeatConfiguration =
        courseConfigurationById.get(collegeCourseId);

      if (!courseSeatConfiguration) {
        throw new EngineInputError(
          `Seat configuration not found for course ${collegeCourseId}`,
        );
      }

      const { acceptedApplicants, rejectedApplicants } =
        selectApplicantsForCourse(
          courseSeatConfiguration,
          allProposingApplicants,
          protectPreviouslyAllottedApplicants,
        );

      tentativelyAcceptedApplicantsByCourse.set(
        collegeCourseId,
        acceptedApplicants,
      );

      // Rejected applicants move to their next course preference.
      for (const rejectedApplicant of rejectedApplicants) {
        const applicantProposalState = rejectedApplicant.applicantState;

        applicantProposalState.nextOptionIndex++;

        if (
          applicantProposalState.nextOptionIndex <
          applicantProposalState.availableCourseOptions.length
        ) {
          applicantsAvailableForNextIteration.push(applicantProposalState);
        } else {
          exhaustedApplicants.push(applicantProposalState);
        }
      }
    }

    applicantsAvailableToPropose = applicantsAvailableForNextIteration;
  }

  // Prepare final allotment results and course-level summaries.
  const finalAllotments: ApplicantAllotment[] = [];
  const courseAllotmentSummaries: CourseAllotmentSummary[] = [];

  for (const courseSeatConfiguration of allotmentEngineInput.courses) {
    const acceptedApplicants =
      tentativelyAcceptedApplicantsByCourse.get(
        courseSeatConfiguration.collegeCourseId,
      ) ?? [];

    // Define all seat pools for closing-rank calculation.
    const seatPoolConfigurations: {
      quota: string;
      seatCapacity: number;
      getApplicantRank: (applicant: RankedApplicant) => number | null;
    }[] = [
      {
        quota: MERIT_QUOTA,
        seatCapacity: courseSeatConfiguration.meritSeatCapacity,
        getApplicantRank: (applicant) => applicant.generalRank,
      },
      ...courseSeatConfiguration.reservedSeatPools.map((reservedSeatPool) => ({
        quota: reservedSeatPool.quota,
        seatCapacity: reservedSeatPool.seatCapacity,
        getApplicantRank:
          reservedSeatPool.rankingMethod === 'general'
            ? (applicant: RankedApplicant) => applicant.generalRank
            : (applicant: RankedApplicant) => applicant.categoryRank,
      })),
    ];

    // Calculate filled seats and closing rank for every pool.
    for (const seatPoolConfiguration of seatPoolConfigurations) {
      const admittedApplicantRanks = acceptedApplicants
        .filter(
          (selection) =>
            selection.allottedQuota === seatPoolConfiguration.quota,
        )
        .map(
          (selection) =>
            seatPoolConfiguration.getApplicantRank(
              selection.selectedApplicant,
            ) as number,
        );

      courseAllotmentSummaries.push({
        collegeCourseId: courseSeatConfiguration.collegeCourseId,
        quota: seatPoolConfiguration.quota,
        seatCapacity: seatPoolConfiguration.seatCapacity,
        filledSeats: admittedApplicantRanks.length,
        closingRank: admittedApplicantRanks.length
          ? Math.max(...admittedApplicantRanks)
          : null,
      });
    }

    // Build the final allotment records.
    for (const selection of acceptedApplicants) {
      const selectedApplicant = selection.selectedApplicant;

      finalAllotments.push({
        applicationId: selectedApplicant.applicantState.applicant.applicationId,
        collegeCourseId: courseSeatConfiguration.collegeCourseId,
        allottedQuota: selection.allottedQuota,
        ...(selection.convertedToQuota && {
          convertedToQuota: selection.convertedToQuota,
        }),
        generalRank: selectedApplicant.generalRank,
        categoryRank: selectedApplicant.categoryRank,
      });
    }
  }

  // Sort final results by application ID for deterministic output.
  finalAllotments.sort((first, second) =>
    compareIds(first.applicationId, second.applicationId),
  );

  // Identify previously allotted applicants who lost their held course.
  const anomalies = exhaustedApplicants
    .filter(
      (applicantState) =>
        applicantState.applicant.previouslyAllottedCourseId !== null,
    )
    .map(
      (applicantState) =>
        `Held applicant ${applicantState.applicant.applicationId} lost held course ${applicantState.applicant.previouslyAllottedCourseId}`,
    );

  return {
    allotments: finalAllotments,
    unAllottedApplicationIds: exhaustedApplicants
      .map((applicantState) => applicantState.applicant.applicationId)
      .sort(compareIds),
    courseSummaries: courseAllotmentSummaries,
    anomalies,
    statistics: {
      totalIterations,
      totalProposals,
    },
  };
}

/**
 * Independently audits the allotment results.
 *
 * Returns an empty array when no violations are found.
 *
 * Validates:
 * 1. Seat capacity
 * 2. One allotment per applicant
 * 3. Protection of previously allotted seats
 * 4. Stability (no blocking applicant-course pair)
 */

export function verifyAllotmentOutcome(
  allotmentEngineInput: AllotmentEngineInput,
  allotmentEngineOutput: AllotmentEngineOutput,
): string[] {
  const protectPreviouslyAllottedApplicants =
    allotmentEngineInput.protectPreviouslyAllottedApplicants ?? true;

  const violations: string[] = [...allotmentEngineOutput.anomalies];

  const courseConfigurationById = new Map<Id, CourseSeatConfiguration>(
    allotmentEngineInput.courses.map((course) => [
      course.collegeCourseId,
      course,
    ]),
  );

  const applicantProposalStateById = new Map<Id, ApplicantProposalState>(
    buildApplicantProposalStates(allotmentEngineInput).map((applicantState) => [
      applicantState.applicant.applicationId,
      applicantState,
    ]),
  );

  const allotmentByApplicationId = new Map<Id, ApplicantAllotment>();

  // Check whether any applicant received multiple allotments.
  for (const allotment of allotmentEngineOutput.allotments) {
    if (allotmentByApplicationId.has(allotment.applicationId)) {
      violations.push(`Application ${allotment.applicationId} allotted twice`);
    }

    allotmentByApplicationId.set(allotment.applicationId, allotment);
  }

  // Check seat capacity for every course and quota.
  for (const courseSummary of allotmentEngineOutput.courseSummaries) {
    if (courseSummary.filledSeats > courseSummary.seatCapacity) {
      violations.push(
        `Course ${courseSummary.collegeCourseId} quota ${courseSummary.quota} over capacity: ${courseSummary.filledSeats}/${courseSummary.seatCapacity}`,
      );
    }
  }

  // Group allotted applicants by their respective courses.
  const allottedApplicantsByCourse = new Map<Id, RankedApplicant[]>();

  for (const allotment of allotmentEngineOutput.allotments) {
    const applicantProposalState = applicantProposalStateById.get(
      allotment.applicationId,
    );

    if (!applicantProposalState) {
      violations.push(
        `Allotment for unknown application ${allotment.applicationId}`,
      );
      continue;
    }

    const allottedCoursePreferenceIndex =
      applicantProposalState.availableCourseOptions.findIndex(
        (courseOption) =>
          courseOption.collegeCourseId === allotment.collegeCourseId,
      );

    if (allottedCoursePreferenceIndex < 0) {
      violations.push(
        `Application ${allotment.applicationId} allotted to a course outside its valid preferences`,
      );
      continue;
    }

    applicantProposalState.nextOptionIndex = allottedCoursePreferenceIndex;

    const rankedApplicant = createRankedApplicant(
      applicantProposalState,
      allotmentEngineInput,
    );

    const courseApplicants =
      allottedApplicantsByCourse.get(allotment.collegeCourseId) ?? [];

    courseApplicants.push(rankedApplicant);

    allottedApplicantsByCourse.set(allotment.collegeCourseId, courseApplicants);
  }

  // Verify held-seat protection and stability for every applicant.
  for (const applicantProposalState of applicantProposalStateById.values()) {
    const applicationId = applicantProposalState.applicant.applicationId;

    const applicantAllotment = allotmentByApplicationId.get(applicationId);

    const previouslyAllottedCourseId =
      applicantProposalState.applicant.previouslyAllottedCourseId;

    const allottedCoursePreferenceIndex = applicantAllotment
      ? applicantProposalState.availableCourseOptions.findIndex(
          (courseOption) =>
            courseOption.collegeCourseId === applicantAllotment.collegeCourseId,
        )
      : applicantProposalState.availableCourseOptions.length;

    // Check that the applicant has not lost their previously allotted seat.
    if (previouslyAllottedCourseId !== null) {
      const previouslyAllottedCourseIndex =
        applicantProposalState.availableCourseOptions.findIndex(
          (courseOption) =>
            courseOption.collegeCourseId === previouslyAllottedCourseId,
        );

      if (
        !applicantAllotment ||
        previouslyAllottedCourseIndex < 0 ||
        allottedCoursePreferenceIndex > previouslyAllottedCourseIndex
      ) {
        violations.push(
          `Application ${applicationId} ended worse than its held course`,
        );
      }
    }

    // Check whether any preferred course would have accepted this applicant.
    for (
      let preferenceIndex = 0;
      preferenceIndex < allottedCoursePreferenceIndex;
      preferenceIndex++
    ) {
      const preferredCollegeCourseId =
        applicantProposalState.availableCourseOptions[preferenceIndex]
          .collegeCourseId;

      applicantProposalState.nextOptionIndex = preferenceIndex;

      const challenger = createRankedApplicant(
        applicantProposalState,
        allotmentEngineInput,
      );

      const courseSeatConfiguration = courseConfigurationById.get(
        preferredCollegeCourseId,
      );

      if (!courseSeatConfiguration) {
        violations.push(
          `Seat configuration not found for course ${preferredCollegeCourseId}`,
        );
        continue;
      }

      const existingApplicants =
        allottedApplicantsByCourse.get(preferredCollegeCourseId) ?? [];

      const { acceptedApplicants } = selectApplicantsForCourse(
        courseSeatConfiguration,
        [...existingApplicants, challenger],
        protectPreviouslyAllottedApplicants,
      );

      const challengerWasAccepted = acceptedApplicants.some(
        (selection) => selection.selectedApplicant === challenger,
      );

      if (challengerWasAccepted) {
        violations.push(
          `Blocking pair: application ${applicationId} and course ${preferredCollegeCourseId}`,
        );
      }
    }
  }
  return violations;
}
