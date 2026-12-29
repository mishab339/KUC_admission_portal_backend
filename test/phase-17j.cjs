// Run with node -r ts-node/register/transpile-only -r tsconfig-paths/register --test test/phase-17j.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  validateCourseRules,
  evaluateCourseRule,
} = require('../src/modules/rules/validation/course-logic');
const {
  SeatMatrixService,
} = require('../src/modules/seat-matrix/services/seat-matrix.service');
const seed = (name) =>
  require('../src/database/seeds/' + name + '/' + name + '.seed.json');
const courses = seed('course');
const colleges = seed('college');
const offerings = seed('college-course');
const distributions = require('../src/database/seeds/college-category-seat/college-category-seat-distributions.seed.json');
const subjects = require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seed.json');
const marks = Object.fromEntries(
  subjects.map((subject, i) => [subject.subjectCode, 101 + i]),
);
const commerce = ['ACC', 'BST', 'MGMT', 'AUDIT', 'CA', 'BANK', 'TAX', 'ECO'];
function context(subjectMarks, extra = {}) {
  const subjectsStudied = Object.keys(subjectMarks);
  return {
    totalMarksObtained: 900,
    subjectMarks,
    subjectsStudied,
    optionalSubject: subjectsStudied,
    additionalLanguageMarks: subjectMarks,
    board: 'VHSE',
    stream: 'SCIENCE',
    aggregatePercent: 75,
    relaxedAggregatePercent: 75,
    category: 'GENERAL',
    hasCostumeDesignSpecialization: true,
    commerceSubjectCount: subjectsStudied.filter((code) =>
      commerce.includes(code),
    ).length,
    ...extra,
  };
}

// Independent expected results for the programme rows on pages 17 to 24.
test('Every open CAP programme has a checked index and eligibility rule', () => {
  const checked = new Set();
  function check(codes, addition, eligible = () => true) {
    for (const code of codes.split(' ')) {
      const course = courses.find((row) => row.courseCode === code);
      assert.ok(course?.isAdmissionOpen && course.isInCap, code);
      checked.add(code);
      for (const subject of validateCourseRules(course))
        assert.ok(subject in marks, subject);
      const cases = [
        context(marks),
        context({}),
        context({ BIO: 150 }),
        context({ CA: 167 }),
        context({ ELEC: 120 }),
        context({ ENG: 140 }, { optionalSubject: [] }),
        context(marks, {
          board: 'CBSE',
          hasCostumeDesignSpecialization: false,
          optionalSubject: [],
          additionalLanguageMarks: {},
        }),
      ];
      for (const percent of [44, 45, 49, 50, 55, 60, 69, 70]) {
        for (const category of ['GENERAL', 'SC', 'ST', 'SEBC']) {
          cases.push(
            context(marks, {
              category,
              aggregatePercent: percent,
              relaxedAggregatePercent: percent + (category === 'SEBC' ? 5 : 0),
            }),
          );
        }
      }
      for (const stream of ['COMMERCE', 'HUMANITIES'])
        cases.push(
          context(marks, {
            stream,
            aggregatePercent: 40,
            relaxedAggregatePercent: 40,
          }),
        );
      for (const input of cases) {
        const expected = eligible(input);
        assert.equal(
          evaluateCourseRule(course.eligibilityRule, input, 'ELIGIBILITY'),
          expected,
          code + ' eligibility',
        );
        if (!expected) continue;
        const subject = (key) => input.subjectMarks[key] ?? 0;
        const actual = evaluateCourseRule(course.indexRule, input, 'INDEX');
        assert.ok(
          Math.abs(actual - (900 + addition(subject, input))) < 1e-8,
          code + ' index ' + actual,
        );
      }
    }
  }
  const has =
    (...keys) =>
    (input) =>
      keys.some((key) => input.subjectsStudied.includes(key));
  const science = (input) => input.stream === 'SCIENCE';
  const scienceMath = (input) => science(input) && has('MATH')(input);
  const minimum = (percent) => (input) =>
    input.relaxedAggregatePercent >= percent;
  const commercePass = (input) =>
    input.stream === 'COMMERCE' || minimum(45)(input);
  const computer = (m) => m('MATH') + 0.2 * Math.max(m('CS'), m('ELEC'));
  const flat =
    (...keys) =>
    (m, input) =>
      has(...keys)(input) ? 50 : 0;
  check('BSC-MATHS BSC-STAT', (m) => m('MATH'), scienceMath);
  check('BSC-PHY', (m) => m('PHY'), has('PHY'));
  check('BSC-CHEM BSC-POLYCHEM', (m) => m('CHEM'), has('CHEM'));
  check(
    'BSC-ZOO BSC-BOT BSC-MICRO BSC-PLANTSCI BSC-FORESTRY BSC-BIOTECH BSC-LIFESCI-COMPBIO',
    (m) => m('BIO'),
    has('BIO'),
  );
  check(
    'BSC-BIOINFO',
    (m) => m('BIO'),
    (x) => science(x) && has('BIO')(x),
  );
  check(
    'BSC-GEOL',
    (m) => 0.15 * m('GEOL'),
    has('PHY', 'CHEM', 'MATH', 'GEOL', 'STAT'),
  );
  check('BSC-GEOG', (m) => m('GEO'));
  const chemistryBiology = (x) => has('CHEM')(x) && has('BIO')(x);
  check('BSC-HSC', (m) => 0.2 * m('HOME_SCI'), chemistryBiology);
  check('BSC-BIOCHEM', (m) => m('CHEM') + m('BIO'), chemistryBiology);
  check('BSC-PSY', (m) => m('PSY'));
  check('BSC-ELEC', computer, science);
  check(
    'BSC-COMPMATHS',
    (m) => m('MATH'),
    (x) =>
      scienceMath(x) &&
      (x.category === 'SC'
        ? x.aggregatePercent >= 60
        : x.category === 'ST'
          ? x.aggregatePercent >= 55
          : minimum(70)(x)),
  );
  check('BSC-HMCT', () => 0, minimum(50));
  check(
    'BSC-FOODTECH',
    (m) => m('PHY') + m('CHEM'),
    (x) => has('PHY')(x) && has('CHEM')(x) && has('BIO', 'MATH')(x),
  );
  check(
    'BSC-PSYNEURO',
    (m) => (m('PSY') ? 0.15 * m('PSY') : 0.1 * m('BIO')),
    minimum(50),
  );
  check(
    'BSC-GEOINFO',
    (m) =>
      0.2 * Math.max(...['GEO', 'GEOL', 'MATH', 'STAT', 'CS', 'CA'].map(m)),
  );
  check('BSC-CS BSC-CS-AIML ISC-CS-AIML', computer, scienceMath);
  check('BCA', computer, has('CS', 'MATH', 'CA', 'IP'));
  check('BSC-CFD', (m, x) =>
    x.board === 'VHSE' && x.hasCostumeDesignSpecialization ? 50 : 0,
  );
  check('BSC-AIML', computer, has('MATH'));
  check(
    'BSC-CYBERSEC',
    (m) =>
      m('MATH') + 0.2 * Math.max(...['CS', 'ELEC', 'IP', 'CA', 'IT'].map(m)),
    scienceMath,
  );
  check('BA-ECO BA-ECO-A BA-ECO-B BA-DEVECO', (m) => 0.25 * m('ECO'));
  check('BA-ARABIC-ISLHIST', flat('ARA', 'ISLAM_HIST'));
  check('BA-URDU-ISLHIST', flat('URD', 'ISLAM_HIST'));
  check('BA-HIST BA-SS-HIST', flat('HIST'));
  check('BA-PHIL', flat('LOGIC', 'PSY'));
  check('BSW BBA-AVIATION-AIRPORT', () => 0, minimum(45));
  check('BA-POLSCI', flat('POL_SCI', 'CIV'));
  check('BA-SS-ECO', flat('ECO'));
  for (const [code, language] of Object.entries({
    'BA-MAL': 'MAL',
    'BA-HIN BA-FUNC-HIN': 'HIN',
    'BA-SANS': 'SAN',
    'BA-KAN': 'KAN',
    'BA-ARABIC': 'ARA',
  }))
    check(
      code,
      (m, x) =>
        2 * (x.additionalLanguageMarks[language] ?? 0) +
        (x.optionalSubject.includes(language) ? 20 : 0),
    );
  check(
    'BA-ENG',
    (m, x) => 2 * m('ENG') + (x.optionalSubject.includes('ENG') ? 20 : 0),
  );
  check(
    'BA-FUNC-ENG',
    (m, x) =>
      2 * m('ENG') +
      (has('COMM_ENG', 'FUNC_ENG', 'JOUR', 'MEDIA', 'ENG_LIT')(x) ? 20 : 0),
  );
  check(
    'BCOM-FINANCE BCOM-COOP BCOM-FINANCE-ADDL BCOM-COOP-ADDL BCOM-MARKETING BCOM-COMPAPP BCOM-LOGISTICS BBA-TTM BBA-RETAIL',
    (m, x) => Math.min(75, 25 * x.commerceSubjectCount),
    commercePass,
  );
  check('BBA BBA-HOSPITAL-ADMIN BBA-LOGISTICS', () => 0, commercePass);
  check('BTTM', (m, x) => (has('TOUR')(x) ? 75 : 0), minimum(50));
  check('BBA-AVIATION-HOSPITALITY', (m, x) =>
    ['VHSE', 'CBSE'].includes(x.board) && has('TRAVEL', 'CATER')(x) ? 75 : 0,
  );
  check('BMMC', (m, x) => (x.optionalSubject.includes('JOUR') ? 10 : 0));
  assert.deepEqual(
    checked,
    new Set(
      courses
        .filter((x) => x.isInCap && x.isAdmissionOpen)
        .map((x) => x.courseCode),
    ),
  );
  assert.equal(checked.size, 67);
  for (const row of courses.filter((x) => !x.isAdmissionOpen))
    assert.equal(row.indexRule, null);
  for (const row of courses.filter((x) => !x.isInCap)) {
    assert.equal(
      require('json-logic-js').apply(row.indexRule, {
        qualifyingExamMarks: 80,
        aptitudeTestMarks: 60,
      }),
      70,
    );
  }
});

test('Annexure I seat counts and every sanctioned seat split', () => {
  const report = fs.readFileSync(
    path.join(__dirname, '../docs/phase-17j-seats.md'),
    'utf8',
  );
  const matrix = Object.create(SeatMatrixService.prototype);
  const entries = report.split('\n').filter((line) => line.startsWith('| KU-'));
  assert.equal(entries.length, 91);
  assert.equal(colleges.length, 91);
  assert.equal(offerings.length, 530);
  let total = 0;
  for (const line of entries) {
    const [, code, , count, details] = line
      .split('|')
      .map((cell) => cell.trim());
    const college = colleges.find((item) => item.collegeCode === code);
    assert.ok(college, code);
    const rows = offerings.filter((item) => item.collegeCode === code);
    assert.equal(
      rows.map((item) => item.courseCode + ' ' + item.seatsCount).join(', '),
      details,
    );
    assert.equal(
      rows.reduce((sum, item) => sum + item.seatsCount, 0),
      Number(count),
    );
    total += Number(count);
    for (const row of rows) {
      assert.ok(courses.some((item) => item.courseCode === row.courseCode));
      const category =
        row.category === 'UNAIDED' ? 'SELF_FINANCE' : college.collegeCategory;
      const community =
        category === 'AIDED' ? college.communityCategory : 'not_applicable';
      const policy = distributions.find(
        (item) =>
          item.collegeCategory === category &&
          item.communityCategory === community,
      );
      assert.ok(policy, code);
      const split = matrix.calculateSanctionedDistribution(
        row.seatsCount,
        policy,
        category,
        college.districtId === 306,
      );
      assert.equal(
        Object.values(split).reduce((sum, value) => sum + value, 0),
        row.seatsCount,
      );
      if (category === 'SELF_FINANCE')
        assert.equal(split.managementSeats, Math.round(row.seatsCount / 2));
    }
  }
  assert.equal(total, 20108);
});

test('College category, Wayanad, statutory seats and linguistic limits for each offering', async () => {
  const capacity = {
    allowEws: true,
    allowPwbd: true,
    allowSports: true,
    allowTransgender: true,
    allowGovtHome: true,
    allowNominees: true,
    allowedNomineeCodes: ['KLM', 'ULM', 'KASHMIRI_QUOTA'],
    maxClassroomCapacity: 200,
  };
  const matrix = Object.assign(Object.create(SeatMatrixService.prototype), {
    capacityConfigRepo: { findOne: async () => capacity },
    distributionRepo: {
      findOne: async ({ where }) =>
        distributions.find((row) =>
          Object.entries(where).every(([key, value]) => row[key] === value),
        ),
    },
    statutoryRepo: {
      find: async () => seed('statutory-quota').filter((row) => row.isActive),
    },
    nomineeRepo: {
      find: async () => seed('nominee').filter((row) => row.isActive),
    },
  });
  for (const row of offerings) {
    const college = colleges.find(
      (item) => item.collegeCode === row.collegeCode,
    );
    const number = Number(college.collegeCode.split('-')[1]);
    const expectedCategory =
      number <= 11
        ? 'GOVERNMENT'
        : number <= 25
          ? 'AIDED'
          : number <= 33
            ? 'GOVT_EDUCATIONAL_INSTITUTION'
            : 'SELF_FINANCE';
    assert.equal(college.collegeCategory, expectedCategory);
    const wayanad = [10, 11].includes(number);
    if (number <= 11) assert.equal(college.districtId === 306, wayanad);
    matrix.collegeCourseRepo = {
      findOne: async () => ({
        ...row,
        college: {
          ...college,
          district: { districtName: wayanad ? 'Wayanad' : 'Other' },
        },
      }),
    };
    const result = await matrix.computeMatrix('sample', '2025-2026');
    const seats = row.seatsCount;
    assert.equal(
      result.statutorySeats.pwbdSeats,
      Math.round((seats * 5) / 100),
    );
    assert.equal(result.statutorySeats.sportsSeats, 2);
    assert.equal(result.statutorySeats.transgenderSeats, 2);
    assert.equal(
      result.statutorySeats.childrensHomeSeats,
      number <= 25 ? 1 : 0,
    );
    assert.equal(
      result.ewsSeats,
      college.communityCategory.endsWith('_minority')
        ? 0
        : Math.round((seats * 10) / 100),
    );
    assert.equal(
      result.nomineeSeats.klmSeats,
      number <= 2 ? Math.round((seats * 5) / 100) : 0,
    );
    assert.equal(
      result.nomineeSeats.ulmSeats,
      number === 7 ? Math.round((seats * 2) / 100) : 0,
    );
    assert.ok(result.nomineeSeats.kashmiriQuotaSeats <= seats / 20);
    if (wayanad)
      assert.ok(result.regularSeats.stSeats > result.regularSeats.scSeats);
    matrix.validateMatrixBeforePublish({
      ...result.regularSeats,
      ...result.statutorySeats,
      ...result.nomineeSeats,
      sanctionedSeats: seats,
      ewsSeats: result.ewsSeats,
      totalCapSeats: result.totalCapSeats,
      totalPhysicalSeats: result.totalPhysicalSeats,
    });
  }
});
