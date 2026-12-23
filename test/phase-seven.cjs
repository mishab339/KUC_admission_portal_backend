require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  runAllotment,
  verifyAllotmentOutcome,
} = require('../src/modules/allotment/engine/allotment.claude.engine');
const {
  AllotmentClaudeEngineService,
} = require('../src/modules/allotment/services/allotment-engine.claude.service');
const {
  QUOTA_COLUMN_PAIRS,
} = require('../src/modules/seat-matrix/services/seat-vacancy.service');
const service = new AllotmentClaudeEngineService();
const row = (applicationId, rankGeneral, categoryCode = 'GENERAL') => ({
  applicationId,
  rankGeneral,
  categoryCode,
  categoryRank: rankGeneral,
  collegeCourseId: 'course',
  priorityNumber: 1,
  optionId: applicationId,
  indexTotal: 500,
  pwdStatus: 0,
  ewsStatus: 0,
});
function rankings(rows) {
  return {
    createQueryBuilder(type, alias) {
      return {
        innerJoin() {
          return this;
        },
        leftJoin() {
          return this;
        },
        select() {
          return this;
        },
        getRawMany: async () =>
          alias === 'grl' ? rows : rows.map((entry) => ({ ...entry })),
      };
    },
  };
}
async function allocate(rows, seats, held = new Map()) {
  const data = await service.loadApplicantsForAllotment(
    rankings(rows),
    new Set(),
    held,
  );
  const source = await service.loadSeatsFromSeatMatrix(
    {
      find: async (type, query) => {
        assert.equal(query.where.status, 'PUBLISHED');
        return [{ collegeCourseId: 'course', ...seats }];
      },
    },
    '2025-2026',
  );
  const input = {
    courses: source.courses,
    applicants: data.applicants,
    applicantRanks: data.ranks,
  };
  const result = runAllotment(input);
  assert.deepEqual(verifyAllotmentOutcome(input, result), []);
  return Object.fromEntries(
    result.allotments.map((entry) => [
      entry.applicationId,
      entry.allottedQuota,
    ]),
  );
}

test('reserved hold protects only the held quota, leaving merit to the best rank', async () => {
  const held = new Map([
    ['holder', { collegeCourseId: 'course', allottedQuota: 'SC' }],
  ]);
  const rows = [
    row('holder', 8, 'SC'),
    row('first', 1),
    row('second', 2, 'SC'),
  ];
  assert.deepEqual(
    await allocate(rows, { generalSeats: 1, scSeats: 1 }, held),
    { first: 'MERIT', holder: 'SC' },
  );
  assert.deepEqual(await allocate(rows, { generalSeats: 1, scSeats: 1 }), {
    first: 'MERIT',
    second: 'SC',
  });
});

test('seeded SEBC_MU and OTHERS work alongside EWS and PwBD using stored ranks', async () => {
  const rows = [
    row('merit', 1, 'OTHERS'),
    row('muslim', 2, 'SEBC_MU'),
    { ...row('ews', 3), ewsStatus: 1, categoryRank: 8 },
    { ...row('later', 4), ewsStatus: 1, categoryRank: 1 },
    { ...row('pwbd', 5), pwdStatus: 1 },
  ];
  assert.deepEqual(
    await allocate(rows, {
      generalSeats: 1,
      sebcMuSeats: 1,
      ewsSeats: 1,
      pwbdSeats: 1,
    }),
    { merit: 'MERIT', muslim: 'SEBC_MU', ews: 'EWS', pwbd: 'PWBD' },
  );
});

test('missing held option must not turn a lower preference into an upgrade', async () => {
  const held = new Map([
    ['holder', { collegeCourseId: 'other', allottedQuota: 'SC' }],
  ]);
  await assert.rejects(
    allocate([row('holder', 1, 'SC')], { generalSeats: 1 }, held),
    /Held option missing/,
  );
});

test('non-reporting exclusion applies to subsequent regular rounds only', async () => {
  for (const round of [
    'SECOND_ALLOTMENT',
    'THIRD_ALLOTMENT',
    'SUPPLEMENTARY',
  ]) {
    let statuses;
    const query = {
      select() {
        return this;
      },
      where(condition, params) {
        statuses = params.statuses;
        return this;
      },
      andWhere() {
        return this;
      },
      getRawMany: async () => [],
    };
    await service.loadExcludedApplicationIds(
      { createQueryBuilder: () => query },
      round,
    );
    assert.ok(statuses.includes('PERMANENT_ADMITTED'));
    assert.equal(
      statuses.includes('CANCELLED_NON_REPORTING'),
      round !== 'SUPPLEMENTARY',
    );
  }
});

test('releasing a held seat restores vacancy totals and rejects unrecorded holds', () => {
  const vacancy = { collegeCourseId: 'course' };
  for (const pair of QUOTA_COLUMN_PAIRS) {
    vacancy[pair.availCol] = 0;
    vacancy[pair.allotCol] = 0;
  }
  vacancy.scAllotted = 1;
  vacancy.sportsAvailable = 2;
  const reconcile = () =>
    service.updateSeatVacanciesFromAllotment(
      [vacancy],
      new Map([['course|SC', 1]]),
      [{ collegeCourseId: 'course', quota: 'SC', filledSeats: 0 }],
    );
  reconcile();
  assert.equal(vacancy.scAvailable, 1);
  assert.equal(vacancy.scAllotted, 0);
  assert.equal(vacancy.totalCapAvailable, 1);
  assert.equal(vacancy.totalPhysicalAvailable, 3);
  assert.throws(reconcile, /Held seats exceed/);
});

test('reporting rounds cannot be executed again', async () => {
  const manager = {
    findOne: async () => ({
      roundType: 'FIRST_ALLOTMENT',
      status: 'REPORTING_OPEN',
    }),
  };
  const engine = new AllotmentClaudeEngineService({
    transaction: (isolation, run) => run(manager),
  });
  await assert.rejects(
    engine.executeAllotment('round', '2025-2026'),
    /not ready/,
  );
});
