// Read-only, isolated audit probes. Does not bootstrap Nest, connect to DB/Redis,
// or call external services. PASS means the reported defect was reproduced.
require('reflect-metadata');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {
  IndexCalculationService,
} = require('../../src/modules/rules/services/index-calculation.service');
const {
  ContextEnricherService,
} = require('../../src/modules/rules/services/context-enricher.service');
const {
  EvaluationService,
} = require('../../src/modules/applicant-option/services/evaluation.service');
const {
  OptionCorrectionWindowGuard,
} = require('../../src/modules/correction/guards/option-correction-window.guard');
const {
  SeatVacancyService,
  QUOTA_COLUMN_PAIRS,
} = require('../../src/modules/seat-matrix/services/seat-vacancy.service');
const {
  globalRulesDataset,
} = require('../../src/database/seeds/rule/global-rule.seeder');
const {
  ApplicationStatus,
} = require('../../src/modules/applications/enum/application-status.enum');
const courses = require('../../src/database/seeds/course/course.seed.json');
const logic = require('json-logic-js');
const results = [];
const originalLog = console.log;
console.log = () => {};
const repo = (value) => ({ findOne: async () => value });
const context = {
  applicationId: 'audit',
  totalMarksObtained: 400,
  aggregatePercent: 80,
  subjectMarks: { Mathematics: 80 },
  subjectsStudied: ['Mathematics'],
  optionalSubjects: [],
  stream: 'COMMERCE',
  category: 'GENERAL',
  numberOfAppearance: 1,
};
async function probe(id, title, fn) {
  try {
    results.push({ id, title, reproduced: true, detail: await fn() });
  } catch (error) {
    results.push({ id, title, reproduced: false, error: error.stack });
  }
}
async function calculate(
  ctx,
  rules = [],
  course = courses.find((c) => c.courseCode === 'BSC-MATHS'),
) {
  return new IndexCalculationService(
    repo({ rules }),
    repo({ ...course, id: 'course' }),
    repo({ id: 'college', districtId: 1, collegeCategory: 'GOVERNMENT' }),
  ).calculateOptionIndexMark('course', 'college', ctx);
}
(async () => {
  await probe('P01', 'Raw marks used without normalization', async () => {
    const value = await calculate(context);
    assert.equal(value.baseMark, 480);
    return { actual: 480, expectedOn1200And200Basis: 1120 };
  });
  await probe('P02', 'Repeat attempt yields NaN deduction', async () => {
    const deduction = globalRulesDataset.filter(
      (r) =>
        r.ruleKey.includes('ATTEMPT') || r.label === 'Repeat-attempt deduction',
    );
    assert.equal(deduction.length, 1);
    const formula = JSON.stringify(deduction[0].formula);
    const ctx = { ...context, numberOfAppearance: 2, attempts: 2 };
    const value = await calculate(ctx, deduction);
    assert.ok(Number.isNaN(value.finalIndexMark));
    return {
      formula,
      actual: 'NaN',
      deduction: value.breakdown.appliedDeductionRules,
    };
  });
  await probe('P03', 'False eligibility rule fails open', async () => {
    const value = await new EvaluationService(
      repo({ eligibilityRule: false }),
    ).checkCourseEligibility('course', context);
    assert.equal(value.isEligible, true);
    return value;
  });
  await probe('P04', 'Seeded SC relaxation is ignored', async () => {
    const service = new ContextEnricherService(
      repo({ rules: globalRulesDataset }),
      { get: async () => null, set: async () => {} },
    );
    const value = await service.enrichForEligibility({
      ...context,
      category: 'SC',
      aggregatePercent: 40,
    });
    assert.equal(value.aggregatePercent, 40);
    return { actualAggregate: 40 };
  });
  await probe('P05', 'Closed option window guard allows request', async () => {
    const request = { user: { id: 'audit' } };
    const guard = new OptionCorrectionWindowGuard(
      {},
      {
        getApplicationByUserId: async () => ({
          id: 'a',
          isLocked: true,
          status: ApplicationStatus.SUBMITTED,
        }),
      },
      { isWindowActive: async () => false },
      { getAllAndOverride: () => false },
    );
    const value = await guard.canActivate({
      getClass: () => null,
      getHandler: () => null,
      switchToHttp: () => ({ getRequest: () => request }),
    });
    assert.equal(value, true);
    return { windowActive: false, allowed: value };
  });
  await probe(
    'P06',
    'Mathematics seed accepts non-science stream',
    async () => {
      const course = courses.find((c) => c.courseCode === 'BSC-MATHS');
      const value = await new EvaluationService(
        repo(course),
      ).checkCourseEligibility('course', context);
      assert.equal(value.isEligible, true);
      return { stream: context.stream, ...value };
    },
  );
  await probe('P07', 'Seeded length operator is not implemented', async () => {
    const affected = courses.filter((c) =>
      JSON.stringify(c.indexRule).includes('"length"'),
    );
    assert.ok(affected.length > 0);
    assert.throws(
      () => logic.apply({ length: [{ var: 'optionalSubjects' }] }, context),
      /Unrecognized operation/,
    );
    return { courses: affected.map((c) => c.courseCode) };
  });
  await probe(
    'P08',
    'Supplementary SC seat immediately converts to open',
    async () => {
      const vacancy = {
        generalAvailable: 0,
        scAvailable: 1,
        stAvailable: 0,
        conversionLog: null,
      };
      new SeatVacancyService(null, null, null).applySupplementaryDeReservation(
        vacancy,
        2,
      );
      assert.equal(vacancy.generalAvailable, 1);
      assert.equal(vacancy.scAvailable, 0);
      return vacancy;
    },
  );
  await probe(
    'P09',
    'Quota mapping omits Kashmiri and misnames strife-hit properties',
    async () => {
      assert.equal(
        QUOTA_COLUMN_PAIRS.some((p) =>
          p.matrixCol.toLowerCase().includes('kashmiri'),
        ),
        false,
      );
      const value = QUOTA_COLUMN_PAIRS.find(
        (p) => p.matrixCol === 'strifeHitSeats',
      );
      assert.equal(value.availCol, 'manipurAvailable');
      return { strifeHitMapping: value, kashmiriMapped: false };
    },
  );
  await probe(
    'P10',
    'NCC C context does not trigger C certificate bonus',
    async () => {
      const value = await calculate(
        { ...context, hasNcc: true, nccCertType: 'C' },
        globalRulesDataset.filter(
          (r) => r.ruleKey.startsWith('NCC_') || r.ruleKey === 'SERVICE_BASE',
        ),
      );
      assert.equal(value.totalBonus, 15);
      return { actual: 15, expectedForVerifiedC: 25 };
    },
  );
  console.log = originalLog;
  fs.writeFileSync(
    __dirname + '/reproduction-results.json',
    JSON.stringify(
      { scope: 'isolated local service probes; no live systems', results },
      null,
      2,
    ),
  );
  console.log(JSON.stringify(results, null, 2));
  if (results.some((r) => !r.reproduced)) process.exitCode = 1;
})().catch((error) => {
  console.log = originalLog;
  console.error(error);
  process.exitCode = 1;
});
