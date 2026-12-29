require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildAcademicRuleInputs,
} = require('../src/modules/rules/context/academic-rule-inputs');
const {
  validateCourseRules,
  evaluateCourseRule,
} = require('../src/modules/rules/validation/course-logic');
const {
  IndexCalculationService,
} = require('../src/modules/rules/services/index-calculation.service');
const {
  ContextEnricherService,
} = require('../src/modules/rules/services/context-enricher.service');
const {
  EvaluationService,
} = require('../src/modules/applicant-option/services/evaluation.service');
const {
  globalRulesDataset: rules,
} = require('../src/database/seeds/rule/global-rule.seeder');
const courses = require('../src/database/seeds/course/course.seed.json');

const course = (code) => courses.find((c) => c.courseCode === code);
const repo = (value) => ({ findOne: async () => value });
const active = { find: async () => [{ rules }] };
const enricher = new ContextEnricherService(active);
const evaluation = new EvaluationService(
  { findOne: async ({ where }) => course(where.id) },
  enricher,
);
const eligible = async (code, ctx) =>
  (await evaluation.checkCourseEligibility(code, ctx)).isEligible;
const score = (code, ctx) =>
  evaluateCourseRule(course(code).indexRule, ctx, 'INDEX');
function context(names = ['Mathematics'], board = 'CBSE', stream = 'Science') {
  const hse = board === 'HSE';
  const record = {
    educationBoard: {
      code: { HSE: 'KERALA_HSE', ISC: 'CISCE' }[board] ?? board,
    },
    academicStream: { code: stream.toUpperCase() },
    totalMaxMark: hse ? 1200 : 500,
    totalObtainedMark: hse ? 960 : 400,
    subjectMarks: names.map((x) => {
      const [subjectName, obtainedMarks = hse ? 160 : 80, isElective = true] =
        Array.isArray(x) ? x : [x];
      return {
        sectionSubject: {
          subject:
            require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seed.json').find(
              (x) => x.subjectName === subjectName,
            ),
          boardSection: {
            section: { code: isElective ? 'ELECTIVE' : 'ADDITIONAL_LANGUAGE' },
          },
        },
        obtainedMarks,
        maxMarks: hse ? 200 : 100,
      };
    }),
  };
  return {
    ...buildAcademicRuleInputs(record),
    applicationId: 'test',
    category: 'GENERAL',
    isPwbd: false,
    numberOfAppearance: 1,
  };
}
test('all open CAP rows produce typed outcomes', async () => {
  for (const c of courses.filter((c) => c.isInCap && c.isAdmissionOpen)) {
    validateCourseRules(c);
    for (const ctx of [
      context(),
      context(['Biology', 'Chemistry', 'Physics']),
      context(['Accountancy'], 'HSE', 'Commerce'),
    ]) {
      assert.equal(
        typeof (await eligible(c.courseCode, ctx)),
        'boolean',
        c.courseCode,
      );
      assert.ok(Number.isFinite(score(c.courseCode, ctx)), c.courseCode);
    }
  }
});
test('equal qualifications produce equal indices and stream gates apply', async () => {
  for (const board of ['HSE', 'CBSE', 'ISC'])
    assert.equal(score('BSC-MATHS', context(undefined, board)), 1120);
  assert.equal(
    await eligible('BSC-MATHS', context(undefined, 'CBSE', 'Commerce')),
    false,
  );
  assert.equal(
    await eligible('BSC-FOODTECH', context(['Physics', 'Chemistry'])),
    false,
  );
  assert.equal(
    await eligible(
      'BSC-FOODTECH',
      context(['Physics', 'Chemistry', 'Biology']),
    ),
    true,
  );
  assert.equal(
    score('BSC-CS', context(['Computer Science', 'Mathematics'])),
    1152,
  );
});
test('commerce cap, optional role and language roles', () => {
  for (const code of [
    'BCOM-FINANCE',
    'BCOM-LOGISTICS',
    'BBA-TTM',
    'BBA-RETAIL',
  ]) {
    assert.equal(
      score(code, context(['Accountancy', 'Business Studies', 'Physics'])),
      1010,
    );
    assert.equal(
      score(
        code,
        context(['Accountancy', 'Business Studies', 'Economics', 'Banking']),
      ),
      1035,
    );
  }
  assert.equal(
    score(
      'BA-MAL',
      context(
        [
          ['Malayalam', 180, false],
          ['Malayalam', 165, true],
        ],
        'HSE',
      ),
    ),
    1340,
  );
  assert.equal(score('BMMC', context([['Journalism', 75, false]])), 960);
  assert.equal(score('BMMC', context(['Journalism'])), 970);
});
test('relaxation is shared and does not override explicit SC cutoffs', async () => {
  const raw = { ...context(), category: 'SC', aggregatePercent: 59 };
  assert.equal(await eligible('BSC-COMPMATHS', raw), false);
  assert.equal(
    await eligible('BSC-COMPMATHS', { ...raw, aggregatePercent: 60 }),
    true,
  );
  const sebc = { ...raw, category: 'SEBC', aggregatePercent: 40 };
  assert.equal(await eligible('BSW', sebc), true);
  assert.equal(
    evaluation.evaluateCourseEligibility(
      course('BSW'),
      await enricher.enrichForEligibility(sebc),
    ),
    true,
  );
  assert.equal(
    await eligible('BSW', {
      ...sebc,
      category: 'GENERAL',
      aggregatePercent: 44.999,
    }),
    false,
  );
});
test('attempts, locality and NCC certificate groups', async () => {
  const calc = new IndexCalculationService(
    active,
    repo(course('BSC-MATHS')),
    repo({ districtId: 5, collegeCategory: 'GOVERNMENT' }),
  );
  for (const [i, d] of [0, 10, 20, 25, 25].entries()) {
    const r = await calc.calculateOptionIndexMark('c', 'g', {
      ...context(),
      numberOfAppearance: i + 1,
      hasNcc: true,
      certificates: { NCC_C: true },
      districtId: 5,
    });
    assert.equal(r.finalIndexMark, 1120 + 25 + 10 - d);
  }
});
test('invalid rules are not scores and false stays false', () => {
  assert.equal(evaluateCourseRule(false, {}, 'ELIGIBILITY'), false);
  for (const rule of [
    null,
    {},
    { length: [1] },
    { '*': [2, { var: 'commerceSubjectCount' }] },
    { var: 'totalMark' },
    { '/': [1, 0] },
    { if: [true, 1, { log: 1 }] },
  ])
    assert.throws(() => evaluateCourseRule(rule, {}, 'INDEX'));
});

test('upgrade is idempotent and refuses to overwrite custom rules', () => {
  const { plan } = require('../scripts/upgrade-course-rules.cjs');
  const changes = require('../docs/course-rule-changes.json');
  const before = courses.map((c) => ({
    ...c,
    ...changes.find((x) => x.courseCode === c.courseCode)?.before,
  }));
  const active = [{ rules }];
  assert.equal(plan(before, active).length, changes.length);
  assert.deepEqual(plan(courses, active), []);
  before[0].eligibilityRule = false;
  assert.throws(() => plan(before, active), /Custom/);
});

test('cached rules use fresh marks and reject invalid changes and relaxed index inputs', () => {
  const rule = { '+': [{ var: 'subjectMarks.MATH' }, 1] };
  assert.equal(
    evaluateCourseRule(rule, { subjectMarks: { MATH: 100 } }, 'INDEX'),
    101,
  );
  assert.equal(
    evaluateCourseRule(rule, { subjectMarks: { MATH: 120 } }, 'INDEX'),
    121,
  );
  assert.throws(() => evaluateCourseRule(rule, {}, 'INDEX'), /missing input/);
  rule['+'][1] = NaN;
  assert.throws(() => evaluateCourseRule(rule, {}, 'INDEX'));
  const relaxed = { var: 'relaxedAggregatePercent' };
  const condition = { '>=': [relaxed, 45] };
  assert.equal(
    evaluateCourseRule(
      condition,
      { relaxedAggregatePercent: 50 },
      'ELIGIBILITY',
    ),
    true,
  );
  assert.throws(
    () =>
      evaluateCourseRule(condition, { relaxedAggregatePercent: 50 }, 'INDEX'),
    /only allowed/,
  );
  for (const indexRule of [
    relaxed,
    { if: [true, 100, relaxed] },
    { var: ['subjectMarks.MATH', relaxed] },
  ]) {
    assert.throws(
      () => validateCourseRules({ ...course('BSW'), indexRule }),
      /only allowed/,
    );
  }
});

test('legacy course migration preserves both eligibility requirements and refuses incomplete rules', async () => {
  const {
    MergeElectiveRequirements1798300000000,
  } = require('../src/database/migration/1798300000000-MergeElectiveRequirements');
  const migration = new MergeElectiveRequirements1798300000000();
  const rows = [
    {
      id: 'course',
      eligibility: JSON.stringify({ '>=': [{ var: 'aggregatePercent' }, 45] }),
      elective: JSON.stringify({ in: ['BIO', { var: 'optionalSubject' }] }),
    },
  ];
  const updates = [];
  const runner = {
    query: async (statement, parameters) =>
      parameters ? updates.push(parameters) : rows,
  };
  await migration.up(runner);
  const merged = JSON.parse(updates[0][0]);
  for (const [aggregatePercent, optionalSubject, expected] of [
    [45, ['BIO'], true],
    [44, ['BIO'], false],
    [45, [], false],
  ]) {
    assert.equal(
      evaluateCourseRule(
        merged,
        { aggregatePercent, optionalSubject },
        'ELIGIBILITY',
      ),
      expected,
    );
  }
  updates.length = 0;
  rows.push({ ...rows[0], eligibility: null });
  await assert.rejects(migration.up(runner), /Review eligibility/);
  assert.equal(updates.length, 0);
});
