require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  conversionPolicy,
  selectConversionSeats,
  validateConversionSettings,
  hasConversionSettings,
  prepareConversion,
  recordConversions,
} = require('../src/modules/allotment/services/reservation-conversion.service');
const {
  runAllotment,
  verifyAllotmentOutcome,
} = require('../src/modules/allotment/engine/allotment.claude.engine');
const {
  releaseSeat,
} = require('../src/modules/admission/services/admission-decision.service');
const {
  QUOTA_COLUMN_PAIRS,
} = require('../src/modules/seat-matrix/services/seat-vacancy.service');
const {
  AllotmentClaudeEngineService,
} = require('../src/modules/allotment/services/allotment-engine.claude.service');
const interchange = {
  roundType: 'THIRD_ALLOTMENT',
  enableScStInterchange: true,
  enableSebcRedistribution: true,
};
const special = { roundType: 'SPECIAL_SC_ST', notificationReference: 'notice' };
const final = { roundType: 'SUPPLEMENTARY', enableReservationConversion: true };
function specialRoundQuery(completed) {
  return {
    innerJoin() {
      return this;
    },
    where() {
      return this;
    },
    andWhere() {
      return this;
    },
    getExists: async () => completed,
  };
}
const government = {
  id: 'course',
  category: 'AIDED',
  college: { collegeCategory: 'GOVERNMENT' },
};
const minority = {
  id: 'course',
  category: 'AIDED',
  college: {
    collegeCategory: 'AIDED',
    communityCategory: 'backward_minority',
    managingCommunityCasteIds: [9],
  },
};
function course(seats, type = final, offering = government) {
  const result = {
    collegeCourseId: offering.id,
    meritSeatCapacity: seats.MERIT ?? 0,
    reservedSeatPools: Object.entries(seats)
      .filter(([quota]) => quota !== 'MERIT')
      .map(([quota, seatCapacity]) => ({
        quota,
        seatCapacity,
        rankingMethod: 'category',
      })),
  };
  result.selectConversionSeats = (proposals) =>
    selectConversionSeats(result, proposals, conversionPolicy(type, offering));
  return result;
}
function student(applicationId, category, rank, details = {}) {
  return {
    applicationId,
    rank,
    preferredCollegeCourseIds: ['course'],
    previouslyAllottedCourseId: null,
    eligibleQuotas: category ? [category] : [],
    ...details,
  };
}
function match(courses, applicants) {
  const applicantRanks = new Map(
    courses.map((row) => [
      row.collegeCourseId,
      new Map(
        applicants.map((candidate) => [
          candidate.applicationId,
          { generalRank: candidate.rank, categoryRank: candidate.rank },
        ]),
      ),
    ]),
  );
  const input = { courses, applicants, applicantRanks };
  const result = runAllotment(input);
  assert.deepEqual(verifyAllotmentOutcome(input, result), []);
  return result;
}
test('SC and ST first receive their own seats and then each other’s residual seats', () => {
  for (const [source, target] of [
    ['SC', 'ST'],
    ['ST', 'SC'],
  ]) {
    const result = match(
      [course({ [source]: 2, MERIT: 2, SPORTS: 2, SEBC_ETB: 1 }, special)],
      [
        student('own', source, 4),
        student('other', target, 2),
        student('open', null, 1),
        student('sebc', 'SEBC_ETB', 3),
      ],
    );
    assert.deepEqual(
      result.allotments.map((row) => [
        row.applicationId,
        row.allottedQuota,
        row.convertedToQuota,
      ]),
      [
        ['other', source, target],
        ['own', source, undefined],
      ],
    );
  }
});
test('SEBC redistribution uses general merit across groups after the original subgroup', () => {
  const result = match(
    [course({ SEBC_ETB: 3 }, interchange)],
    [
      student('own', 'SEBC_ETB', 10),
      student('A', 'SEBC_MU', 3),
      student('B', 'SEBC_LC', 4),
      student('C', 'SEBC_OBH', 2),
      student('open', null, 1),
    ],
  );
  assert.deepEqual(
    result.allotments.map((row) => row.applicationId),
    ['A', 'C', 'own'],
  );
});
test('backward minority, OEC, SEBC, open priority uses only matching community', () => {
  const applicants = [
    student('open', null, 1),
    student('sebc', 'SEBC_MU', 2),
    student('oec', null, 3, { isOec: true }),
    student('minority', null, 5, { communityCasteId: 9 }),
    student('unrelated', null, 4, { communityCasteId: 12 }),
  ];
  const expected = ['MANAGING_COMMUNITY', 'OEC', 'SEBC_MU', 'OPEN_MERIT'];
  for (let size = 1; size <= 4; size++) {
    const result = match([course({ SC: size }, final, minority)], applicants);
    assert.deepEqual(
      result.allotments.map((row) => row.convertedToQuota).sort(),
      expected.slice(0, size).sort(),
    );
  }
  const result = match([course({ ST: 1 })], applicants);
  assert.equal(result.allotments[0].applicationId, 'oec');
});
test('unaided, self financing, sports and EWS vacancies are not converted', () => {
  for (const offering of [
    { ...government, category: 'UNAIDED' },
    { ...government, college: { collegeCategory: 'SELF_FINANCE' } },
  ]) {
    assert.equal(
      match(
        [course({ SC: 1, SEBC_MU: 1 }, final, offering)],
        [student('open', null, 1)],
      ).allotments.length,
      0,
    );
  }
  assert.equal(
    match([course({ SPORTS: 1, EWS: 1 })], [student('open', null, 1)])
      .allotments.length,
    0,
  );
});
test('conversion flags are opt-in and special allotment requires a notice', async () => {
  assert.equal(hasConversionSettings({ roundType: 'FIRST_ALLOTMENT' }), false);
  assert.throws(
    () => validateConversionSettings({ roundType: 'SPECIAL_SC_ST' }),
    /notice/,
  );
  validateConversionSettings(special);
  assert.throws(
    () => validateConversionSettings({ ...interchange, roundType: 'TRIAL' }),
    /trial/,
  );
  assert.throws(
    () =>
      validateConversionSettings({
        ...interchange,
        enableReservationConversion: true,
      }),
    /supplementary/,
  );
  assert.throws(
    () =>
      validateConversionSettings({
        ...special,
        enableSebcRedistribution: true,
      }),
    /SC.ST/,
  );
  const manager = { createQueryBuilder: () => specialRoundQuery(true) };
  manager.find = async () => [
    {
      ...minority,
      college: { ...minority.college, managingCommunityCasteIds: [] },
    },
  ];
  await assert.rejects(
    prepareConversion(
      manager,
      { ...final, roundNumber: 6 },
      [course({ SC: 1 })],
      [],
    ),
    /managing community/,
  );
});
test('approved community membership is required, rejected category cannot claim minority priority', async () => {
  const manager = {
    createQueryBuilder: () => specialRoundQuery(true),
    countBy: async () => 1,
    find: async (type) =>
      type.name === 'CollegeCourse'
        ? [minority]
        : [
            {
              applicationId: 'rejected',
              isEligibleForCommunityReservation: true,
              casteId: 9,
              isCategoryClaimRejected: true,
            },
            {
              applicationId: 'valid',
              isEligibleForCommunityReservation: true,
              casteId: 9,
            },
          ],
  };
  const applicants = [
    student('rejected', null, 1),
    student('valid', 'SEBC_MU', 2),
  ];
  const courses = [course({ SC: 1 })];
  await prepareConversion(
    manager,
    { ...final, roundNumber: 6 },
    courses,
    applicants,
  );
  assert.equal(match(courses, applicants).allotments[0].applicationId, 'valid');
});
test('upgrade frees the converted source seat and a retained OEC hold survives a later regular run', () => {
  const holder = student('holder', null, 8, {
    previouslyAllottedCourseId: 'course',
    previouslyAllottedQuota: 'SC',
    holdsConvertedSeat: true,
    preferredCollegeCourseIds: ['better', 'course'],
    isOec: true,
  });
  const original = course({ SC: 1 });
  const better = course({ ST: 1 }, final, { ...government, id: 'better' });
  const other = student('other', 'SC', 1);
  const upgraded = match([original, better], [holder, other]);
  assert.deepEqual(
    upgraded.allotments.map((row) => row.collegeCourseId),
    ['better', 'course'],
  );
  delete original.selectConversionSeats;
  assert.deepEqual(
    match([original], [holder, other]).allotments.map(
      (row) => row.applicationId,
    ),
    ['holder'],
  );
});
test('converted and unfilled seats reconcile with reporting and history without increasing total seats', () => {
  const row = {
    collegeCourseId: 'course',
    roundId: 'round',
    conversionLog: [],
  };
  for (const pair of QUOTA_COLUMN_PAIRS) {
    row[pair.availCol] = 0;
    row[pair.allotCol] = 0;
  }
  row.scAvailable = 3;
  row.sebcLcAvailable = 1;
  row.sportsAvailable = 1;
  const result = match(
    [course({ SC: 3, SEBC_LC: 1 })],
    [student('oec', null, 2, { isOec: true }), student('open', null, 1)],
  );
  const engine = new AllotmentClaudeEngineService();
  engine.updateSeatVacanciesFromAllotment(
    [row],
    new Map(),
    result.courseSummaries,
  );
  const records = result.allotments.map((entry) => ({
    collegeCourseId: 'course',
    roundId: 'round',
    status: 'ALLOTTED',
    convertedFromQuota: entry.allottedQuota,
    allottedQuota: entry.convertedToQuota,
  }));
  recordConversions(
    { roundNumber: 6, ...final },
    [row],
    records,
    new Map([['course', conversionPolicy(final, government)]]),
  );
  assert.equal(row.generalAvailable, 2);
  assert.equal(row.generalAllotted, 1);
  assert.equal(row.scAllotted, 1);
  assert.equal(
    row.conversionLog.reduce((sum, entry) => sum + entry.seatsConverted, 0),
    4,
  );
  for (const record of records) releaseSeat(row, record);
  assert.equal(row.scAvailable, 1);
  assert.equal(row.generalAvailable, 3);
  assert.equal(row.totalCapAvailable, 4);
  assert.equal(row.totalPhysicalAvailable, 5);
});

test('a fully held SC quota does not require a special round unless an upgrade leaves it vacant', async () => {
  const manager = {
    createQueryBuilder: () => specialRoundQuery(false),
    find: async (type) =>
      type.name === 'CollegeCourse'
        ? [government]
        : [{ applicationId: 'holder' }, { applicationId: 'other' }],
  };
  const round = { ...final, roundNumber: 6 };
  const applicants = [
    student('holder', 'SC', 1, {
      previouslyAllottedCourseId: 'course',
      previouslyAllottedQuota: 'SC',
    }),
    student('other', null, 2),
  ];
  const courses = [course({ SC: 1, SEBC_MU: 1 })];
  const policies = await prepareConversion(manager, round, courses, applicants);
  const result = match(courses, applicants);
  assert.equal(
    result.allotments.find((entry) => entry.applicationId === 'holder')
      .allottedQuota,
    'SC',
  );
  assert.equal(
    result.allotments.find((entry) => entry.applicationId === 'other')
      .convertedToQuota,
    'OPEN_MERIT',
  );
  assert.throws(
    () =>
      recordConversions(
        round,
        [{ collegeCourseId: 'course', scAvailable: 1 }],
        [],
        policies,
      ),
    /special allotment/,
  );
});

test('normal selection keeps merit, PwBD and EWS, then fills residual SC only when enabled', () => {
  const applicants = [
    student('merit', null, 1),
    student('pwd', 'PWBD', 2),
    student('ews', 'EWS', 3),
    student('st', 'ST', 4),
    student('mu', 'SEBC_MU', 5),
  ];
  const seats = { MERIT: 1, PWBD: 1, EWS: 1, SC: 1, SEBC_ETB: 1 };
  for (const [flags, extra] of [
    [{}, []],
    [{ enableScStInterchange: true }, ['st']],
    [{ enableSebcRedistribution: true }, ['mu']],
    [interchange, ['st', 'mu']],
  ]) {
    const result = match(
      [course(seats, { roundType: 'FIRST_ALLOTMENT', ...flags })],
      applicants,
    );
    assert.deepEqual(
      result.allotments.map((row) => row.applicationId).sort(),
      ['merit', 'pwd', 'ews', ...extra].sort(),
    );
  }
});
test('first round needs no predecessor and a special round cannot be bypassed by a final conversion', async () => {
  const manager = {
    createQueryBuilder: () => specialRoundQuery(false),
    find: async () => [government],
  };
  const applicants = [student('open', null, 1)];
  const courses = [course({ SC: 1 })];
  await prepareConversion(
    manager,
    { roundType: 'FIRST_ALLOTMENT', enableScStInterchange: true },
    courses,
    applicants,
    '2025-2026',
  );
  assert.equal(match(courses, applicants).allotments.length, 0);
  const policies = await prepareConversion(
    manager,
    { ...final, roundNumber: 4 },
    courses,
    applicants,
    '2025-2026',
  );
  assert.equal(match(courses, applicants).allotments.length, 0);
  assert.throws(
    () =>
      recordConversions(
        final,
        [{ collegeCourseId: 'course', scAvailable: 1 }],
        [],
        policies,
      ),
    /special allotment/,
  );
});
