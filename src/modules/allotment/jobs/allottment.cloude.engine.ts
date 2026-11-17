export const MERIT = 'MERIT';

export interface CourseSeats {
  collegeCourseId: number;
  meritSeats: number;
  /** community code -> reserved seats still vacant for that community */
  communitySeats: Readonly<Record<string, number>>;
}

export interface EngineApplicant {
  applicationId: number;
  /** Community used for reserved seats; null = merit seats only. */
  community: string | null;
  /** Active options, best preference first. */
  options: readonly number[];
  /** Course held from the previous round, if the applicant chose HOLD. */
  heldCollegeCourseId: number | null;
}

export interface RankEntry {
  general: number;
  /** Rank inside the applicant's community list for this course, if any. */
  community: number | null;
}

export interface EngineInput {
  courses: readonly CourseSeats[];
  applicants: readonly EngineApplicant[];
  /** ranks.get(collegeCourseId).get(applicationId). Absent = not eligible. */
  ranks: ReadonlyMap<number, ReadonlyMap<number, RankEntry>>;
  /** Held applicants outrank new proposers at the held course. Default true. */
  protectHeld?: boolean;
}

export interface Allotment {
  applicationId: number;
  collegeCourseId: number;
  /** 1-based position in the applicant's original option list. */
  optionPriority: number;
  /** MERIT or the community code of the seat that was used. */
  quota: string;
  generalRank: number;
}

export interface CourseSummary {
  collegeCourseId: number;
  quota: string;
  capacity: number;
  filled: number;
  /** Rank of the last admitted candidate in that quota (closing rank). */
  closingRank: number | null;
}

export interface EngineOutput {
  allotments: Allotment[];
  unAllotted: number[];
  summaries: CourseSummary[];
  anomalies: string[];
  stats: { iterations: number; proposals: number };
}

export class EngineInputError extends Error {}

interface ListItem {
  collegeCourseId: number;
  priority: number;
}

interface ApplicantState {
  applicant: EngineApplicant;
  list: ListItem[];
  ptr: number;
}

interface Candidate {
  state: ApplicantState;
  general: number;
  community: number | null;
  incumbent: boolean;
}

interface Selection {
  candidate: Candidate;
  quota: string;
}

function cmp(
  a: Candidate,
  b: Candidate,
  rank: (c: Candidate) => number,
  protectHeld: boolean,
): number {
  if (protectHeld && a.incumbent !== b.incumbent) return a.incumbent ? -1 : 1;
  const d = rank(a) - rank(b);
  return d !== 0
    ? d
    : a.state.applicant.applicationId - b.state.applicant.applicationId;
}

/** A course's choice function: who it keeps out of a pool of proposers. */
export function selectCandidates(
  seats: CourseSeats,
  pool: readonly Candidate[],
  protectHeld: boolean,
) {
  const accepted: Selection[] = [];
  const rejected: Candidate[] = [];

  const byGeneral = [...pool].sort((a, b) =>
    cmp(a, b, (c) => c.general, protectHeld),
  );

  for (let i = 0; i < byGeneral.length && i < seats.meritSeats; i++) {
    accepted.push({ candidate: byGeneral[i], quota: MERIT });
  }

  const byCommunity = new Map<string, Candidate[]>();

  for (const candidate of byGeneral.slice(seats.meritSeats)) {
    const community = candidate.state.applicant.community;
    const cap = community ? (seats.communitySeats[community] ?? 0) : 0;
    if (!community || cap <= 0 || candidate.community === null) {
      rejected.push(candidate);
      continue;
    }

    const bucket = byCommunity.get(community) ?? [];
    bucket.push(candidate);
    byCommunity.set(community, bucket);
  }

  for (const [community, bucket] of byCommunity) {
    bucket.sort((a, b) => cmp(a, b, (c) => c.community as number, protectHeld));
    const capacity = seats.communitySeats[community];
    bucket.forEach((candidate, i) => {
      if (i < capacity) accepted.push({ candidate, quota: community });
      else rejected.push(candidate);
    });
  }
  return { accepted, rejected };
}

function buildStates(input: EngineInput): ApplicantState[] {
  const courseIds = new Set(input.courses.map((c) => c.collegeCourseId));

  return input.applicants.map((applicant) => {
    const options = [...new Set(applicant.options)];

    let limit = options.length;

    if (applicant.heldCollegeCourseId !== null) {
      const idx = options.indexOf(applicant.heldCollegeCourseId);

      if (idx < 0) {
        throw new EngineInputError(
          `Application ${applicant.applicationId} holds course ${applicant.heldCollegeCourseId} which is not in its options`,
        );
      }

      limit = idx + 1; // options after the held one are never considered
    }

    const list: ListItem[] = [];

    options.slice(0, limit).forEach((collegeCourseId, i) => {
      const eligible = input.ranks
        .get(collegeCourseId)
        ?.has(applicant.applicationId);

      if (courseIds.has(collegeCourseId) && eligible) {
        list.push({ collegeCourseId, priority: i + 1 });
      }
    });
    return { applicant, list, ptr: 0 };
  });
}

function makeCandidate(state: ApplicantState, input: EngineInput): Candidate {
  const cc = state.list[state.ptr].collegeCourseId;
  const rank = input.ranks.get(cc)!.get(state.applicant.applicationId)!;
  return {
    state,
    general: rank.general,
    community: rank.community,
    incumbent: state.applicant.heldCollegeCourseId === cc,
  };
}

export function runAllotment(input: EngineInput): EngineOutput {
  const protectHeld = input.protectHeld ?? true;
  const seatsById = new Map(input.courses.map((c) => [c.collegeCourseId, c]));
  const states = buildStates(input);

  const tentative = new Map<number, Selection[]>();
  const exhausted: ApplicantState[] = [];

  let free = states.filter((s) => s.list.length > 0);
  for (const s of states) if (s.list.length === 0) exhausted.push(s);

  let iterations = 0;
  let proposals = 0;

  while (free.length > 0) {
    iterations++;
    const incoming = new Map<number, Candidate[]>();
    for (const state of free) {
      const candidate = makeCandidate(state, input);
      const cc = state.list[state.ptr].collegeCourseId;
      const bucket = incoming.get(cc) ?? [];
      bucket.push(candidate);
      incoming.set(cc, bucket);

      proposals++;
    }

    const next: ApplicantState[] = [];
    for (const [cc, newComers] of incoming) {
      const kept = (tentative.get(cc) ?? []).map((s) => s.candidate);
      const { accepted, rejected } = selectCandidates(
        seatsById.get(cc)!,
        [...kept, ...newComers],
        protectHeld,
      );

      tentative.set(cc, accepted);
      for (const { state } of rejected) {
        state.ptr++;
        if (state.ptr < state.list.length) next.push(state);
        else exhausted.push(state);
      }
    }

    free = next;
  }

  const allotments: Allotment[] = [];
  const summaries: CourseSummary[] = [];

  for (const course of input.courses) {
    const accepted = tentative.get(course.collegeCourseId) ?? [];
    const quotas: [string, number][] = [
      [MERIT, course.meritSeats],
      ...Object.entries(course.communitySeats),
    ];

    for (const [quota, capacity] of quotas) {
      const rows = accepted.filter((a) => a.quota === quota);
      const key = (a: Selection) =>
        quota === MERIT
          ? a.candidate.general
          : (a.candidate.community as number);
      summaries.push({
        collegeCourseId: course.collegeCourseId,
        quota,
        capacity,
        filled: rows.length,
        closingRank: rows.length ? Math.max(...rows.map(key)) : null,
      });
    }

    for (const { candidate, quota } of accepted) {
      allotments.push({
        applicationId: candidate.state.applicant.applicationId,
        collegeCourseId: course.collegeCourseId,
        optionPriority: candidate.state.list[candidate.state.ptr].priority,
        quota,
        generalRank: candidate.general,
      });
    }
  }
  allotments.sort((a, b) => a.applicationId - b.applicationId);

  const anomalies = exhausted
    .filter((s) => s.applicant.heldCollegeCourseId !== null)
    .map(
      (s) =>
        `Held applicant ${s.applicant.applicationId} lost held course ${s.applicant.heldCollegeCourseId}`,
    );

  return {
    allotments,
    unAllotted: exhausted
      .map((s) => s.applicant.applicationId)
      .sort((a, b) => a - b),
    summaries,
    anomalies,
    stats: { iterations, proposals },
  };
}

/**
 * Independent post-run audit. Returns human-readable violations (empty = OK).
 * Checks capacity, single allotment, hold safety and stability (no blocking pair).
 */

export function verifyOutcome(
  input: EngineInput,
  output: EngineOutput,
): string[] {
  const protectHeld = input.protectHeld ?? true;
  const violations: string[] = [...output.anomalies];
  const seatsById = new Map(input.courses.map((c) => [c.collegeCourseId, c]));

  const byApp = new Map<number, Allotment>();

  const states = new Map(
    buildStates(input).map((s) => [s.applicant.applicationId, s]),
  );

  for (const a of output.allotments) {
    if (byApp.has(a.applicationId))
      violations.push(`Application ${a.applicationId} allotted twice`);
    byApp.set(a.applicationId, a);
  }

  const used = new Map<string, number>();
  for (const a of output.allotments) {
    const k = `${a.collegeCourseId}|${a.quota}`;
    used.set(k, (used.get(k) ?? 0) + 1);
  }

  for (const [k, n] of used) {
    const [cc, quota] = k.split('|');
    const seats = seatsById.get(Number(cc))!;
    const cap =
      quota === MERIT ? seats.meritSeats : (seats.communitySeats[quota] ?? 0);
    if (n > cap)
      violations.push(`Course ${cc} quota ${quota} over capacity: ${n}/${cap}`);
  }

  const perCourse = new Map<number, Candidate[]>();

  for (const a of output.allotments) {
    const state = states.get(a.applicationId)!;
    state.ptr = state.list.findIndex(
      (i) => i.collegeCourseId === a.collegeCourseId,
    );

    const arr = perCourse.get(a.collegeCourseId) ?? [];
    arr.push(makeCandidate(state, input));
    perCourse.set(a.collegeCourseId, arr);
  }

  for (const state of states.values()) {
    const got = byApp.get(state.applicant.applicationId);
    const held = state.applicant.heldCollegeCourseId;

    if (held !== null) {
      const heldPriority =
        state.list.find((i) => i.collegeCourseId === held)?.priority ??
        Infinity;

      if (!got || got.optionPriority > heldPriority) {
        violations.push(
          `Application ${state.applicant.applicationId} ended worse than its held course`,
        );
      }
    }
    const limit = got
      ? state.list.findIndex((i) => i.collegeCourseId === got.collegeCourseId)
      : state.list.length;

    for (let i = 0; i < limit; i++) {
      const cc = state.list[i].collegeCourseId;
      state.ptr = i;

      const challenger = makeCandidate(state, input);
      const pool = [...(perCourse.get(cc) ?? []), challenger];
      const { accepted } = selectCandidates(
        seatsById.get(cc)!,
        pool,
        protectHeld,
      );
      if (accepted.some((s) => s.candidate === challenger)) {
        violations.push(
          `Blocking pair: application ${state.applicant.applicationId} and course ${cc}`,
        );
      }
    }
  }
  return violations;
}
