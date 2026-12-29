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
  evaluateCourseRule,
} = require('../src/modules/rules/validation/course-logic');
const {
  globalRulesDataset,
} = require('../src/database/seeds/rule/global-rule.seeder');
const courses = require('../src/database/seeds/course/course.seed.json');
const findCourse = (courseCode) =>
  courses.find((course) => course.courseCode === courseCode);
const student = {
  category: 'GENERAL',
  isPwbd: false,
  board: 'CBSE',
  stream: 'SCIENCE',
  subjectMarks: {},
  subjectsStudied: [],
  optionalSubject: [],
  aggregatePercent: 80,
  totalMarksObtained: 960,
  numberOfAppearance: 1,
  certificates: {},
};
function evaluateOption(
  courseCode,
  changes = {},
  college = {},
  rules = globalRulesDataset,
) {
  return IndexCalculationService.evaluateLoadedOption(
    courseCode,
    'college',
    findCourse(courseCode),
    college,
    { rules },
    { ...student, ...changes },
  );
}

test('section 7 base marks for each open seeded programme at 960 total and 160 per subject', () => {
  // A synthetic formula fixture, not an admissible transcript.
  const subjectCodes =
    'MATH PHY CHEM BIO GEOL GEO HOME_SCI PSY CS ELEC STAT ECO ARA URD ISLAM_HIST HIST LOGIC POL_SCI CIV MAL HIN SAN KAN ENG COMM_ENG JOUR TOUR TRAVEL CATER'.split(
      ' ',
    );
  const subjectMarks = Object.fromEntries(
    subjectCodes.map((subjectCode) => [subjectCode, 160]),
  );
  const expectedGroups = [
    [
      1120,
      'BSC-MATHS BSC-STAT BSC-COMPMATHS BSC-PHY BSC-CHEM BSC-POLYCHEM BSC-ZOO BSC-BOT BSC-MICRO BSC-PLANTSCI BSC-FORESTRY BSC-BIOINFO BSC-BIOTECH BSC-LIFESCI-COMPBIO BSC-GEOG BSC-PSY',
    ],
    [984, 'BSC-GEOL BSC-PSYNEURO'],
    [992, 'BSC-HSC BSC-GEOINFO'],
    [1280, 'BSC-BIOCHEM BSC-FOODTECH'],
    [1152, 'BSC-ELEC BSC-CS BSC-CS-AIML ISC-CS-AIML BCA BSC-AIML BSC-CYBERSEC'],
    [
      960,
      'BSC-HMCT BSW BBA BBA-AVIATION-AIRPORT BBA-HOSPITAL-ADMIN BBA-LOGISTICS BSC-CFD',
    ],
    [1000, 'BA-ECO BA-DEVECO BA-ECO-A BA-ECO-B'],
    [
      1010,
      'BA-ARABIC-ISLHIST BA-URDU-ISLHIST BA-HIST BA-SS-HIST BA-PHIL BA-POLSCI BA-SS-ECO',
    ],
    [
      1300,
      'BA-MAL BA-HIN BA-FUNC-HIN BA-SANS BA-KAN BA-ARABIC BA-ENG BA-FUNC-ENG',
    ],
    [
      1035,
      'BCOM-FINANCE BCOM-COOP BCOM-MARKETING BCOM-COMPAPP BCOM-LOGISTICS BBA-TTM BBA-RETAIL BCOM-FINANCE-ADDL BCOM-COOP-ADDL BTTM BBA-AVIATION-HOSPITALITY',
    ],
    [970, 'BMMC'],
  ];
  const covered = [];
  for (const [expectedMark, courseCodes] of expectedGroups) {
    for (const courseCode of courseCodes.split(' ')) {
      covered.push(courseCode);
      const result = evaluateOption(courseCode, {
        subjectMarks,
        subjectsStudied: subjectCodes,
        optionalSubject: subjectCodes,
        additionalLanguageMarks: subjectMarks,
        commerceSubjectCount: 4,
      });
      assert.equal(result?.baseMark, expectedMark, courseCode);
    }
  }
  assert.deepEqual(
    covered.sort(),
    courses
      .filter(
        (course) => course.isInCap && course.isActive && course.isAdmissionOpen,
      )
      .map((course) => course.courseCode)
      .sort(),
  );
});

test('VHSE includes only six qualifying components and rewards only mapped vocational theory', () => {
  const roles = [
    'ENGLISH',
    'ENTREPRENEURSHIP',
    'VOCATIONAL_THEORY',
    'ELECTIVE',
    'ELECTIVE',
    'ELECTIVE',
    'VOCATIONAL_PRACTICAL',
  ];
  const subjectMarks = roles.map((subjectRole, position) => ({
    maxMarks: 200,
    obtainedMarks: 160,
    sectionSubject: {
      includeInQualifyingTotal: position !== 6,
      subject: {
        subjectCode: [
          'ENG',
          'ENT',
          'DESIGN',
          'PHY',
          'CHEM',
          'MATH',
          'PRACTICAL',
        ][position],
      },
      boardSection: {
        isActive: position !== 6,
        section: { code: subjectRole },
      },
    },
  }));
  const transcript = {
    educationBoard: { name: 'VHSE' },
    academicStream: { streamName: 'Science' },
    totalMaxMark: 1200,
    totalObtainedMark: 960,
    subjectMarks,
  };
  const inputs = buildAcademicRuleInputs(transcript);
  assert.equal(inputs.subjectsStudied.includes('PRACTICAL'), false);
  assert.equal(evaluateOption('BSC-CFD', inputs).baseMark, 960);
  subjectMarks[2].sectionSubject.subject.groupCodes = ['COSTUME_DESIGN'];
  assert.equal(
    evaluateOption('BSC-CFD', buildAcademicRuleInputs(transcript)).baseMark,
    1010,
  );
  assert.throws(
    () => buildAcademicRuleInputs({ ...transcript, totalObtainedMark: 959 }),
    /VHSE/,
  );
  subjectMarks[2].sectionSubject.boardSection.isActive = false;
  assert.throws(() => buildAcademicRuleInputs(transcript), /VHSE/);
});

test('ordinary transcripts must pass eligibility and relaxed percentages never add index points', () => {
  assert.equal(evaluateOption('BSC-MATHS'), null);
  assert.equal(
    evaluateOption('BSW', { aggregatePercent: 39.999, category: 'SEBC' }),
    null,
  );
  for (const category of ['SC', 'ST', 'SEBC']) {
    assert.equal(
      evaluateOption('BSW', {
        aggregatePercent: 40,
        totalMarksObtained: 480,
        category,
      }).baseMark,
      480,
    );
  }
  assert.equal(
    evaluateOption('BSW', {
      aggregatePercent: 35,
      totalMarksObtained: 420,
      isPwbd: true,
    }).baseMark,
    420,
  );
  assert.throws(() => evaluateOption('BSC-IDF'), /unavailable/);
  assert.throws(() => evaluateOption('BA-SOCSCI'), /unavailable/);
});
test('unreached branches may reference absent subjects, required marks cannot be missing', () => {
  const rule = { or: [true, { '>': [{ var: 'subjectMarks.PHY' }, 0] }] };
  assert.equal(evaluateCourseRule(rule, student, 'ELIGIBILITY'), true);
  rule.or[0] = false;
  assert.throws(
    () => evaluateCourseRule(rule, student, 'ELIGIBILITY'),
    /missing input/,
  );
});
test('locality uses real district identity, and taluk comparison ignores whitespace and case', () => {
  const college = {
    districtId: 812,
    district: { districtName: 'Wayanad' },
    collegeCategory: 'SELF_FINANCE',
    taluk: ' Mananthavady ',
  };
  assert.equal(
    evaluateOption('BSW', { districtId: 812, category: 'ST' }, college)
      .totalWeightage,
    20,
  );
  assert.equal(
    evaluateOption(
      'BSW',
      { districtId: 306, category: 'ST' },
      { ...college, districtId: 306, district: { districtName: 'Kannur' } },
    ).totalWeightage,
    0,
  );
  assert.equal(
    evaluateOption('BSW', { taluk: 'mananthavady' }, college).totalWeightage,
    10,
  );
  assert.equal(evaluateOption('BSW', {}, college).totalWeightage, 0);
});
test('service awards exclude each other and require the Scouts certificate claim', () => {
  assert.equal(evaluateOption('BSW', { hasScouts: true }).totalBonus, 0);
  assert.equal(
    evaluateOption('BSW', {
      hasScouts: true,
      certificates: { RajyamudraOrNanmamudra: true },
    }).totalBonus,
    15,
  );
  assert.equal(
    evaluateOption('BSW', {
      hasNss: true,
      hasNcc: true,
      hasSpc: true,
      certificates: { NCC_B: true },
      isExServiceDependent: true,
    }).totalBonus,
    35,
  );
});
test('preserve close marks and skip deductions whose condition is false', () => {
  const conditionalRules = globalRulesDataset.map((rule) =>
    rule.ruleType === 'DEDUCTION'
      ? { ...rule, condition: { '==': [1, 2] } }
      : rule,
  );
  const result = evaluateOption(
    'BSW',
    { totalMarksObtained: 960.0041, numberOfAppearance: 3 },
    {},
    conditionalRules,
  );
  assert.equal(result.finalIndexMark, 960.0041);
  assert.ok(
    result.finalIndexMark >
      evaluateOption('BSW', { totalMarksObtained: 960.004 }).finalIndexMark,
  );
});

test('only approved service claims can bridge an aggregate shortfall, once', () => {
  for (const [claims, bonus] of [
    [{ hasNcc: true }, 15],
    [{ hasNcc: true, certificates: { NCC_B: true } }, 20],
    [{ hasNcc: true, certificates: { NCC_B: true, NCC_C: true } }, 25],
    [{ hasScouts: true, certificates: { RajyamudraOrNanmamudra: true } }, 15],
  ]) {
    const totalMarksObtained = 540 - bonus;
    const applicant = {
      ...claims,
      totalMarksObtained,
      aggregatePercent: totalMarksObtained / 12,
    };
    const result = evaluateOption('BSW', applicant);
    assert.equal(result.baseMark, totalMarksObtained);
    assert.equal(result.finalIndexMark, 540);
    assert.equal(
      evaluateOption('BSW', {
        ...applicant,
        totalMarksObtained: totalMarksObtained - 1,
        aggregatePercent: (totalMarksObtained - 1) / 12,
      }),
      null,
    );
  }
  assert.equal(
    evaluateOption('BSW', {
      aggregatePercent: 44,
      totalMarksObtained: 528,
      hasNss: true,
      hasSpc: true,
      hasScouts: true,
      isExServiceDependent: true,
    }),
    null,
  );
});

test('bonus does not replace Maths or waive the explicit SC minimum', () => {
  const applicant = {
    category: 'SC',
    hasNcc: true,
    totalMarksObtained: 705,
    aggregatePercent: 58.75,
  };
  assert.equal(evaluateOption('BSC-COMPMATHS', applicant), null);
  const withMaths = {
    ...applicant,
    subjectsStudied: ['MATH'],
    subjectMarks: { MATH: 130 },
  };
  assert.equal(evaluateOption('BSC-COMPMATHS', withMaths).baseMark, 835);
  assert.equal(
    evaluateOption('BSC-COMPMATHS', { ...withMaths, hasNcc: false }),
    null,
  );
});

test('Wayanad ST award stacks with matching taluk', () => {
  assert.equal(
    evaluateOption(
      'BSW',
      { districtId: 812, category: 'ST', taluk: 'Mananthavady' },
      {
        districtId: 812,
        district: { districtName: 'Wayanad' },
        collegeCategory: 'SELF_FINANCE',
        taluk: 'Mananthavady',
      },
    ).totalWeightage,
    30,
  );
});

test('an unresolved memo blocks both admission decisions before writing', async () => {
  const {
    AdmissionDecisionService,
  } = require('../src/modules/admission/services/admission-decision.service');
  for (const decision of ['TEMPORARY', 'PERMANENT']) {
    const rows = [
      {
        status: 'REPORTING_OPEN',
        reportingStartDate: new Date(Date.now() - 60000),
        reportingEndDate: new Date(Date.now() + 60000),
      },
      {
        status: 'ALLOTTED',
        allottedPreferenceNumber: 2,
        application: { userId: 'owner' },
        collegeVerifiedAt: new Date(),
      },
      { status: 'OPEN' },
    ];
    const service = new AdmissionDecisionService({
      transaction: (callback) =>
        callback({ findOne: async () => rows.shift() }),
    });
    await assert.rejects(
      service.submitAdmissionDecision(
        'round',
        'application',
        'owner',
        decision,
      ),
      /defect memo/,
    );
  }
});

test('preview and ranking use the same normalized bonus across boards', async () => {
  const {
    ContextEnricherService,
  } = require('../src/modules/rules/services/context-enricher.service');
  const {
    EvaluationService,
  } = require('../src/modules/applicant-option/services/evaluation.service');
  const preview = new EvaluationService(
    { findOne: async () => findCourse('BSW') },
    new ContextEnricherService({
      find: async () => [{ rules: globalRulesDataset }],
    }),
  );
  for (const [code, totalMaxMark, totalObtainedMark] of [
    ['CBSE', 500, 220],
    ['KERALA_HSE', 1200, 528],
  ]) {
    const inputs = buildAcademicRuleInputs({
      educationBoard: { code },
      academicStream: { code: 'SCIENCE' },
      totalMaxMark,
      totalObtainedMark,
      subjectMarks: ['ENG', 'MATH', 'PHY', 'CHEM', 'BIO'].map(
        (subjectCode) => ({
          sectionSubject: {
            subject: { subjectCode },
            boardSection: { section: { code: 'ELECTIVE' } },
          },
          obtainedMarks: totalObtainedMark / 5,
          maxMarks: totalMaxMark / 5,
        }),
      ),
    });
    const applicant = { ...student, ...inputs, hasNcc: true };
    assert.equal(
      (await preview.checkCourseEligibility('BSW', applicant)).isEligible,
      true,
    );
    assert.equal(applicant.aggregatePercent, 44);
    assert.equal(evaluateOption('BSW', applicant).finalIndexMark, 543);
  }
});
