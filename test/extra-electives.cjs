require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildAcademicRuleInputs,
} = require('../src/modules/rules/context/academic-rule-inputs');
const {
  IndexCalculationService,
} = require('../src/modules/rules/services/index-calculation.service');
const {
  EvaluationService,
} = require('../src/modules/applicant-option/services/evaluation.service');
const {
  validateApplicantOptions,
} = require('../src/modules/applications/services/application-state');
const {
  SystemSettingsService,
} = require('../src/modules/system-settings/services/system-settings.service');
const {
  AcademicService,
} = require('../src/modules/academics/services/academic.service');
const {
  AcademicAdminService,
} = require('../src/modules/academics/services/academic-admin.service');
const {
  ApplicantIndexService,
} = require('../src/modules/applicant-option/services/applicant-index.service');
const { validate } = require('class-validator');
const { plainToInstance } = require('class-transformer');
const {
  UploadApplicantOptionsDto,
} = require('../src/modules/applicant-option/dto/save-opton.dto');
const section = {
  id: 2,
  section: { code: 'ELECTIVE' },
  minSubject: 3,
  maxSubject: 6,
};
function record() {
  return {
    educationBoard: { code: 'CISCE', name: 'Renamed board' },
    academicStream: { code: 'SCIENCE', streamName: 'Science' },
    totalMaxMark: 600,
    totalObtainedMark: 523,
    subjectMarks: ['ENG', 'MATH', 'PHY', 'CHEM', 'BIO', 'CS'].map(
      (subjectCode, i) => ({
        id: 'm' + i,
        sectionSubjectId: i + 1,
        obtainedMarks: [85, 95, 90, 80, 75, 98][i],
        maxMarks: 100,
        sectionSubject: {
          id: i + 1,
          totalMark: 100,
          includeInQualifyingTotal: true,
          subject: { subjectCode },
          boardSection: i ? section : { id: 1, section: { code: 'ENGLISH' } },
        },
      }),
    ),
  };
}
function context(r = record()) {
  return {
    ...buildAcademicRuleInputs(r),
    applicationId: 'app',
    numberOfAppearance: 1,
    category: 'GENERAL',
  };
}
const course = {
  isActive: true,
  isInCap: true,
  isAdmissionOpen: true,
  courseCode: 'TEST',
  eligibilityRule: true,
  indexRule: { var: 'totalMarksObtained' },
};
const repo = (value) => ({ findOne: async () => value });
const rules = repo({ rules: [] });
const calculator = (c) =>
  new IndexCalculationService(rules, repo(c), repo({ id: 'college' }));
const evaluator = (c) =>
  new EvaluationService(repo(c), { getActiveRules: async () => [] });
const score = (c, ctx = context()) =>
  calculator(c).calculateOptionIndexMark('course', 'college', ctx);
const has = (code) => ({ in: [code, { var: 'optionalSubject' }] });
test('ten combinations preserve English, original transcript and per-course results', async () => {
  const ctx = context();
  assert.equal(ctx.electiveCombinations.length, 10);
  assert.equal(ctx.subjectsStudied.length, 6);
  const m = await score({ ...course, eligibilityRule: has('MATH') }, ctx);
  const b = await score({ ...course, eligibilityRule: has('BIO') }, ctx);
  assert.equal(m.electiveSelection.qualifyingObtainedMark, 368);
  assert.equal(m.finalIndexMark, 1104);
  assert.equal(b.electiveSelection.qualifyingObtainedMark, 353);
  assert.equal(b.electiveSelection.eligibleCombinationCount, 6);
  assert.equal(b.electiveSelection.qualifyingMaxMark, 400);
  assert.deepEqual(b.electiveSelection.electiveCodes, ['BIO', 'CS', 'MATH']);
  assert.ok(ctx.electiveCombinations.every((v) => v.subjectMarks.ENG === 170));
  assert.equal(ctx.subjectsStudied.length, 6);
});
test('the final index can prefer a lower raw aggregate, ties use only selected marks', async () => {
  const c = {
    ...course,
    tieBreakerSubjectName: 'PHY',
    indexRule: {
      '+': [{ var: 'totalMarksObtained' }, { var: ['subjectMarks.BIO', 0] }],
    },
  };
  const result = await score(c);
  assert.equal(result.finalIndexMark, 1196);
  assert.equal(result.tieSubjectMark, 180);
  const r = record();
  r.subjectMarks.reverse();
  assert.deepEqual(await score(c, context(r)), result);
  const db = new ApplicantIndexService(
    {},
    {},
    repo({ course: c, courseId: 'course', collegeId: 'college' }),
    {},
    repo({ id: 'o' }),
    { getApplicantEligibilityAndIndexingData: async () => context() },
    evaluator(c),
    calculator(c),
  );
  db.upsertStatus = async () => {};
  db.upsertResult = async (_, x) => x;
  const stored = await db.computeAndStore('o', 'app', 'cc');
  assert.equal(stored.subjectMark, null);
  assert.deepEqual(
    stored.breakdown.electiveSelection,
    result.electiveSelection,
  );
});
test('eligibility cannot mix incompatible groups or use the full transcript percentage', async () => {
  const c = {
    ...course,
    eligibilityRule: { and: [has('BIO'), has('MATH'), has('PHY'), has('CS')] },
  };
  const ctx = context();
  assert.equal(
    (await evaluator(c).checkCourseEligibility('course', ctx)).isEligible,
    false,
  );
  await assert.rejects(score(c, ctx), /does not meet/);
  const threshold = {
    ...course,
    eligibilityRule: { '>=': [{ var: 'aggregatePercent' }, 92] },
  };
  assert.equal(
    (await evaluator(threshold).checkCourseEligibility('course', ctx))
      .isEligible,
    true,
  );
  assert.equal(
    (await score(threshold)).electiveSelection.eligibleCombinationCount,
    1,
  );
});
test('required electives, compulsory subjects and exactly three marks', async () => {
  const c = { ...course, metadata: { requiredElectiveRule: has('BIO') } };
  assert.ok(validateCourseRules(c).has('BIO'));
  assert.equal((await score(c)).electiveSelection.qualifyingObtainedMark, 353);
  const r = record();
  r.subjectMarks[3].sectionSubject.isCompulsory = true;
  assert.equal(context(r).electiveCombinations.length, 6);
  assert.ok(
    context(r).electiveCombinations.every((v) =>
      v.optionalSubject.includes('CHEM'),
    ),
  );
  r.subjectMarks.length = 4;
  assert.equal(context(r).electiveCombinations.length, 1);
  await assert.rejects(score(c, context(r)), /does not meet/);
  assert.throws(() =>
    validateElectiveEvaluationSubjectCount({
      ...section,
      section: { code: 'ENGLISH' },
    }),
  );
  assert.throws(() =>
    validateElectiveEvaluationSubjectCount({
      ...section,
      evaluationSubjectCount: 4,
    }),
  );
  assert.throws(() =>
    validateElectiveEvaluationSubjectCount({ ...section, maxSubject: 200 }),
  );
});
test('form accepts all marks when the chosen group fits the board ceiling', async () => {
  const r = record();
  const lookup = {
    findBoardById: async () => ({ maxMarks: 600 }),
    getBoardSections: async () => [
      {
        id: 1,
        isRequired: true,
        minSubject: 1,
        maxSubject: 1,
        sectionSubjects: [r.subjectMarks[0].sectionSubject],
      },
      {
        ...section,
        isRequired: true,
        sectionSubjects: r.subjectMarks.slice(1).map((m) => m.sectionSubject),
      },
    ],
  };
  const svc = new AcademicService(null, null, lookup);
  const dto = { ...r, boardId: 1, streamId: 2 };
  assert.equal(
    (await svc.validateAndCalculateAcademicMarks(dto)).totalMaxMark,
    600,
  );
  lookup.findBoardById = async () => ({ maxMarks: 400 });
  await assert.rejects(svc.validateAndCalculateAcademicMarks(dto), /maximum/);
});
test('used academic sections cannot change how marks are evaluated', async () => {
  const admin = Object.create(AcademicAdminService.prototype);
  admin.dataSource = {
    transaction: (fn) =>
      fn({ findOne: async () => section, existsBy: async () => true }),
  };
  await assert.rejects(
    admin.updateElectiveSectionLimits(2, section),
    /already has marks/,
  );
});
test('default 20 options, admin changes in both directions, valid priorities still required', async () => {
  let setting = null;
  const manager = {
    findOneBy: async () => setting,
    find: async (_, opts) => opts.where.id.value,
  };
  const choices = (n) =>
    Array.from({ length: n }, (_, i) => ({
      collegeCourseId: String(i + 1),
      priorityNumber: i + 1,
    }));
  await validateApplicantOptions(manager, choices(20));
  await assert.rejects(validateApplicantOptions(manager, choices(21)), /20/);
  const svc = new SystemSettingsService({
    ...manager,
    create: (x) => x,
    save: async (x) => (setting = x),
  });
  const save = (value, dataType = 'NUMBER') =>
    svc.setSetting(
      { key: 'MAX_OPTIONS_PER_APPLICATION', dataType, value },
      'admin',
    );
  for (const v of ['0', '-1', '2.5', '1e3']) await assert.rejects(save(v));
  await assert.rejects(save('25', 'STRING'));
  await save('25');
  await validateApplicantOptions(manager, choices(25));
  assert.equal(
    (
      await validate(
        plainToInstance(UploadApplicantOptionsDto, { options: choices(25) }),
      )
    ).length,
    0,
  );
  await save('2');
  await assert.rejects(validateApplicantOptions(manager, choices(3)), /to 2/);
  await assert.rejects(
    validateApplicantOptions(manager, [choices(1)[0], choices(3)[2]]),
    /consecutively/,
  );
});

test('student list and preview both respect the course elective rule', async () => {
  const {
    ApplicantOptionService,
  } = require('../src/modules/applicant-option/services/applicant-option.service');
  const service = Object.create(ApplicantOptionService.prototype);
  const a = {
    ...course,
    id: 'yes',
    metadata: { requiredElectiveRule: has('BIO') },
  };
  const b = {
    ...course,
    id: 'no',
    metadata: { requiredElectiveRule: has('GEOL') },
  };
  service.getActiveCourses = async () => [a, b];
  service.evaluationService = evaluator(a);
  service.collegeCourseRepository = {
    find: async () => [
      {
        id: 'cc',
        courseId: 'yes',
        collegeId: 'col',
        college: { id: 'col', isActive: true },
      },
    ],
  };
  const listed = await service.getFlatEligibleOptions(context());
  assert.deepEqual(
    listed.eligibleCourses.map((x) => x.courseId),
    ['yes'],
  );
  await assert.rejects(score(b), /does not meet/);
});
test('unchanged boards still include every subject', async () => {
  const r = record();
  for (const m of r.subjectMarks)
    m.sectionSubject.boardSection = {
      ...m.sectionSubject.boardSection,
      evaluationSubjectCount: null,
    };
  const ctx = context(r);
  assert.equal(ctx.electiveCombinations, undefined);
  assert.equal((await score(course, ctx)).finalIndexMark, 1046);
});
