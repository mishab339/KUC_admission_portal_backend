require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  SeatMatrixService,
} = require('../src/modules/seat-matrix/services/seat-matrix.service');
const {
  SeatVacancyService,
  QUOTA_COLUMN_PAIRS,
} = require('../src/modules/seat-matrix/services/seat-vacancy.service');
const distributions = require('../src/database/seeds/college-category-seat/college-category-seat-distributions.seed.json');
const nominees = require('../src/database/seeds/nominee/nominee.seed.json');
const {
  CollegeCommunityCategory,
} = require('../src/modules/colleges/enums/college-community-category.enum');
const service = new SeatMatrixService();
const year = '2025-2026';

test('all seeded distributions conserve sanctioned seats including odd sizes', () => {
  for (const distribution of distributions) {
    if (distribution.communityCategory) {
      assert.ok(
        Object.values(CollegeCommunityCategory).includes(
          distribution.communityCategory,
        ),
      );
    }
    for (let size = 1; size <= 200; size++) {
      const seats = service.calculateSanctionedDistribution(
        size,
        distribution,
        distribution.collegeCategory,
        false,
      );
      assert.equal(
        Object.values(seats).reduce((sum, count) => sum + count, 0),
        size,
      );
    }
  }
});

test('Wayanad government seats invert SC and ST and invalid percentages fail', () => {
  const distribution = distributions.find(
    (row) => row.collegeCategory === 'GOVERNMENT',
  );
  const seats = service.calculateSanctionedDistribution(
    100,
    distribution,
    'GOVERNMENT',
    true,
  );
  assert.equal(seats.scSeats, 5);
  assert.equal(seats.stSeats, 15);
  for (const generalQuotaPercent of [59, 61, -1, NaN]) {
    assert.throws(() =>
      service.calculateSanctionedDistribution(
        100,
        { ...distribution, generalQuotaPercent },
        'GOVERNMENT',
        false,
      ),
    );
  }
});

test('minority unaided courses exclude EWS and government educational institutions use the self financing split', async () => {
  const college = {
    collegeCategory: 'AIDED',
    communityCategory: 'forward_minority',
  };
  const course = { college, seatsCount: 100, category: 'UNAIDED' };
  const matrixService = new SeatMatrixService();
  matrixService.collegeCourseRepo = { findOne: async () => course };
  matrixService.capacityConfigRepo = {
    findOne: async () => ({ allowEws: true, maxClassroomCapacity: 110 }),
  };
  matrixService.statutoryRepo = matrixService.nomineeRepo = {
    find: async () => [],
  };
  matrixService.distributionRepo = {
    findOne: async ({ where }) => {
      assert.equal(where.collegeCategory, 'SELF_FINANCE');
      assert.equal(where.communityCategory, 'not_applicable');
      return distributions.find(
        (row) => row.collegeCategory === where.collegeCategory,
      );
    },
  };
  const minority = await matrixService.computeMatrix('course', year);
  assert.equal(minority.ewsSeats, 0);
  assert.equal(minority.totalCapSeats, 50);
  college.collegeCategory = 'GOVT_EDUCATIONAL_INSTITUTION';
  college.communityCategory = 'not_applicable';
  course.category = 'AIDED';
  const government = await matrixService.computeMatrix('course', year);
  assert.equal(government.totalCapSeats, 60);
  assert.equal(government.totalPhysicalSeats, 110);
});

test('linguistic quotas follow seeded college restrictions and migrant quota cannot exceed five percent', () => {
  const config = { allowNominees: true, allowedNomineeCodes: ['KLM', 'ULM'] };
  for (const code of config.allowedNomineeCodes) {
    for (const college of nominees.find((row) => row.code === code)
      .eligibleCollegeCodes) {
      assert.deepEqual(
        service
          .filterApplicableNominees(nominees, config, college)
          .map((row) => row.code),
        [code],
      );
    }
  }
  assert.deepEqual(
    service.filterApplicableNominees(nominees, config, 'OTHER'),
    [],
  );
  assert.equal(
    service.calculateNomineeSeats(30, [
      { code: 'KASHMIRI_QUOTA', seatsValue: 5, SeatValueType: 'PERCENTAGE' },
    ]).kashmiriQuotaSeats,
    1,
  );
});

function draft() {
  return {
    ...Object.fromEntries(
      QUOTA_COLUMN_PAIRS.map((pair) => [pair.matrixCol, 0]),
    ),
    id: 'matrix',
    status: 'DRAFT',
    generalSeats: 8,
    scSeats: 2,
    sanctionedSeats: 10,
    strifeHitSeats: 2,
    kashmiriQuotaSeats: 1,
    totalCapSeats: 10,
    totalPhysicalSeats: 13,
  };
}

test('publication needs only a balanced draft and rejects negative or unbalanced quotas', async () => {
  const matrix = draft();
  const manager = {
    findOne: async (type) => {
      assert.equal(type.name, 'SeatMatrix');
      return matrix;
    },
    merge: (type, row, changes) => Object.assign(row, changes),
    save: async () => {},
  };
  await new SeatMatrixService({
    transaction: (run) => run(manager),
  }).publishSeatMatrix('matrix', 'staff');
  assert.equal(matrix.status, 'PUBLISHED');
  assert.throws(() =>
    service.validateMatrixBeforePublish({ ...draft(), managementSeats: 1 }),
  );
  assert.throws(() =>
    service.validateMatrixBeforePublish({
      ...draft(),
      generalSeats: 11,
      scSeats: -1,
    }),
  );
});

async function prepare(roundType, source, options) {
  const round = {
    id: 'current',
    roundType,
    roundNumber: 2,
    status: 'UPCOMING',
  };
  let saved;
  const manager = {
    findOne: async (type, query) =>
      query.where.id ? round : { id: 'previous', status: 'COMPLETED' },
    find: async () => [source],
    create: (type, row) => row,
    save: async (type, rows) => {
      if (Array.isArray(rows)) saved = rows[0];
    },
  };
  await new SeatVacancyService({
    transaction: (run) => run(manager),
  }).prepareVacanciesForRound('current', 'staff', year, options);
  assert.equal(round.status, 'VACANCY_PREPARED');
  return saved;
}

test('trial and first round initialize both nominee quotas and supplementary keeps reserved seats', async () => {
  for (const type of ['TRIAL', 'FIRST_ALLOTMENT']) {
    const previous = await prepare(type, draft());
    assert.equal(previous.strifeHitAvailable, 2);
    assert.equal(previous.kashmiriMigrantAvailable, 1);
    previous.scAvailable = 1;
    previous.scAllotted = 1;
    const next = await prepare('SUPPLEMENTARY', previous);
    assert.equal(next.scAvailable, 1);
    assert.equal(next.scAllotted, 1);
    assert.equal(next.generalAvailable, 8);
    assert.equal(next.totalCapAvailable, 9);
    assert.equal(next.totalPhysicalAvailable, 12);
    await assert.rejects(
      prepare('SUPPLEMENTARY', previous, { applyDeReservation: true }),
      /cannot be converted/,
    );
    await assert.rejects(
      prepare('SECOND_ALLOTMENT', { ...previous, scAvailable: -1 }),
      /Invalid seat count/,
    );
  }
  await assert.rejects(
    prepare('TRIAL', { ...draft(), totalPhysicalSeats: 12 }),
    /totals/,
  );
});
