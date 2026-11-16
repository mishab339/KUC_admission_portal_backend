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

  for(const [community,bucket] of byCommunity){
    bucket.sort((a, b) => cmp(a, b, (c) => c.community as number, protectHeld));
    const cap = seats.communitySeats[community];

    
  }
}


