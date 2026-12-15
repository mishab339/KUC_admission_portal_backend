import {
  CourseSeats,
  EngineApplicant,
  EngineInput,
  MERIT,
  RankEntry,
  runAllotment,
  verifyOutcome,
} from '@/modules/allotment/engine/allotment.claude.engine';

type RankMap = Map<number, Map<number, RankEntry>>;

function ranksFrom(
  rows: [cc: number, app: number, general: number, community?: number][],
): RankMap {
  const m: RankMap = new Map();
  for (const [cc, app, general, community] of rows) {
    if (!m.has(cc)) m.set(cc, new Map());
    m.get(cc)!.set(app, { general, community: community ?? null });
  }
  return m;
}

const app = (
  applicationId: number,
  options: number[],
  community: string | null = null,
  held: number | null = null,
): EngineApplicant => ({
  applicationId,
  options,
  community,
  heldCollegeCourseId: held,
});

const course = (
  id: number,
  meritSeats: number,
  communitySeats: Record<string, number> = {},
): CourseSeats => ({
  collegeCourseId: id,
  meritSeats,
  communitySeats,
});

describe('allotment engine', () => {
  it('allots by merit and cascades rejected applicants to the next option', () => {
    const input: EngineInput = {
      courses: [course(1, 1), course(2, 2)],
      applicants: [app(10, [1, 2]), app(11, [1, 2]), app(12, [1, 2])],
      ranks: ranksFrom([
        [1, 10, 1],
        [1, 11, 2],
        [1, 12, 3],
        [2, 10, 3],
        [2, 11, 2],
        [2, 12, 1],
      ]),
    };
    const out = runAllotment(input);
    const byApp = Object.fromEntries(
      out.allotments.map((a) => [a.applicationId, a.collegeCourseId]),
    );
    expect(byApp).toEqual({ 10: 1, 11: 2, 12: 2 });
    expect(verifyOutcome(input, out)).toEqual([]);
  });

  it('reserved candidate who makes merit does not consume a reserved seat', () => {
    const input: EngineInput = {
      courses: [course(1, 1, { SC: 1 })],
      applicants: [app(1, [1], 'SC'), app(2, [1], 'SC'), app(3, [1], null)],
      ranks: ranksFrom([
        [1, 1, 1, 1],
        [1, 2, 2, 2],
        [1, 3, 3],
      ]),
    };
    const out = runAllotment(input);
    const byApp = Object.fromEntries(
      out.allotments.map((a) => [a.applicationId, a.quota]),
    );
    expect(byApp).toEqual({ 1: MERIT, 2: 'SC' });
    expect(out.unAllotted).toEqual([3]);
    expect(verifyOutcome(input, out)).toEqual([]);
  });

  it('hold: upgrade frees the held seat for someone else within the same run', () => {
    // A (rank 1 at course 2, rank 5 at course 1) holds course 2 and wants course 1,
    // where one seat was freed. B wants course 2 and has no seat yet.
    const input: EngineInput = {
      courses: [course(1, 1), course(2, 1)],
      applicants: [app(1, [1, 2], null, 2), app(2, [2], null, null)],
      ranks: ranksFrom([
        [1, 1, 5],
        [2, 1, 1],
        [2, 2, 2],
      ]),
    };
    const out = runAllotment(input);
    const byApp = Object.fromEntries(
      out.allotments.map((a) => [a.applicationId, a.collegeCourseId]),
    );
    expect(byApp).toEqual({ 1: 1, 2: 2 });
    expect(verifyOutcome(input, out)).toEqual([]);
  });

  it('hold: a held seat is kept when nothing better is available and cannot be taken', () => {
    const input: EngineInput = {
      courses: [course(1, 0), course(2, 1)],
      applicants: [app(1, [1, 2], null, 2), app(2, [2], null, null)],
      ranks: ranksFrom([
        [1, 1, 1],
        [2, 1, 9],
        [2, 2, 1],
      ]),
    };
    const out = runAllotment(input);
    const byApp = Object.fromEntries(
      out.allotments.map((a) => [a.applicationId, a.collegeCourseId]),
    );
    expect(byApp).toEqual({ 1: 2 });
    expect(out.unAllotted).toEqual([2]);
  });

  it('is deterministic regardless of input order', () => {
    const base = randomInstance(7);
    const a = runAllotment(base);
    const b = runAllotment({
      ...base,
      applicants: [...base.applicants].reverse(),
    });
    expect(b.allotments).toEqual(a.allotments);
  });

  it('is stable, within capacity and hold-safe on 300 random instances', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const input = randomInstance(seed);
      const out = runAllotment(input);
      expect(verifyOutcome(input, out)).toEqual([]);
    }
  });
});

/** Small seeded PRNG so failures are reproducible. */
function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function randomInstance(seed: number): EngineInput {
  const rnd = prng(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  const communities = ['SC', 'ST', 'EZ'];
  const nCourses = 2 + int(4);
  const nApps = 5 + int(40);

  const courses: CourseSeats[] = [];
  for (let c = 1; c <= nCourses; c++) {
    const communitySeats: Record<string, number> = {};
    for (const k of communities) if (rnd() < 0.6) communitySeats[k] = int(3);
    courses.push(course(c, int(5), communitySeats));
  }

  const ranks: RankMap = new Map();
  const applicants: EngineApplicant[] = [];
  for (let c = 1; c <= nCourses; c++) ranks.set(c, new Map());
  const perCourseOrder = new Map<number, number[]>();
  for (let c = 1; c <= nCourses; c++) {
    perCourseOrder.set(
      c,
      shuffle(
        Array.from({ length: nApps }, (_, i) => i + 1),
        rnd,
      ),
    );
  }

  for (let a = 1; a <= nApps; a++) {
    const community = rnd() < 0.7 ? communities[int(3)] : null;
    const options = shuffle(
      courses.map((c) => c.collegeCourseId),
      rnd,
    ).slice(0, 1 + int(nCourses));
    const held = rnd() < 0.25 ? options[int(options.length)] : null;
    applicants.push({
      applicationId: a,
      community,
      options,
      heldCollegeCourseId: held,
    });
  }

  for (let c = 1; c <= nCourses; c++) {
    const order = perCourseOrder.get(c)!;
    const commCounters: Record<string, number> = {};
    order.forEach((appId, i) => {
      const applicant = applicants[appId - 1];
      let community: number | null = null;
      if (applicant.community) {
        commCounters[applicant.community] =
          (commCounters[applicant.community] ?? 0) + 1;
        community = commCounters[applicant.community];
      }
      if (rnd() < 0.9 || applicant.heldCollegeCourseId === c) {
        ranks.get(c)!.set(appId, { general: i + 1, community });
      }
    });
  }

  // A held course must be capacity-feasible: guarantee seats for holders.
  for (const c of courses) {
    const holders = applicants.filter(
      (a) => a.heldCollegeCourseId === c.collegeCourseId,
    );
    c.meritSeats = Math.max(c.meritSeats, holders.length);
  }
  return { courses, applicants, ranks };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
