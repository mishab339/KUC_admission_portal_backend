require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  AcademicService,
} = require('../src/modules/academics/services/academic.service');
const {
  AcademicLookupService,
} = require('../src/modules/academics/services/academic-lookup.service');
const {
  buildAcademicRuleInputs,
} = require('../src/modules/rules/context/academic-rule-inputs');
const {
  validateCourseRules,
  validateRule,
} = require('../src/modules/rules/validation/course-logic');
const {
  planSubjects,
} = require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seeder');
const seed = require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seed.json');
const courses = require('../src/database/seeds/course/course.seed.json');
function slot(id, subjectCode, extra = {}) {
  return {
    id,
    totalMark: 100,
    isActive: true,
    includeInQualifyingTotal: true,
    subject: { subjectCode, isActive: true },
    ...extra,
  };
}
function section(id, slots, extra = {}) {
  return {
    id,
    sectionId: id,
    section: { sectionName: 'S' + id },
    minSubject: 1,
    maxSubject: 2,
    isRequired: true,
    sectionSubjects: slots,
    ...extra,
  };
}
function setup(board = { maxMarks: 500 }) {
  const rows = [
    section(1, [
      slot(1, 'MATH', { isCompulsory: true }),
      slot(2, 'PHY'),
      slot(3, 'CHEM', { isActive: false }),
    ]),
    section(2, [slot(4, 'CS', { includeInQualifyingTotal: false })], {
      isRequired: false,
    }),
  ];
  const look = new AcademicLookupService(
    { findOneBy: async () => board },
    null,
    { findOne: async ({ where }) => (where.streamId === 2 ? { id: 9 } : null) },
    {
      find: async ({ where }) => {
        assert.equal(where.length, 2);
        assert.equal(where[1].boardStreamId, 9);
        return rows;
      },
    },
  );
  const service = new AcademicService(null, null, look);
  return {
    rows,
    look,
    submit: (ids, extra = {}) =>
      service.validateAndCalculateAcademicMarks({
        streamId: 2,
        boardId: 1,
        totalObtainedMark: 80,
        totalMaxMark: 100,
        subjectMarks: ids.map((sectionSubjectId) => ({
          sectionSubjectId,
          obtainedMarks: 80,
        })),
        ...extra,
      }),
  };
}
test('invalid stream never falls back to common sections', async () => {
  const { look } = setup();
  await assert.rejects(look.getBoardSections(1, 77), /stream/);
  assert.deepEqual(
    (await look.getBoardSectionsSubject(1, 2))[0].sectionSubjects.map(
      (x) => x.id,
    ),
    [1, 2],
  );
});
test('submission enforces required sections, compulsory subjects, duplicate and inactive slots', async () => {
  const { submit } = setup();
  await submit([1]);
  for (const ids of [[1, 1], [2], [4], [1, 3], [1, 99]])
    await assert.rejects(submit(ids));
  await assert.rejects(
    submit([1], {
      subjectMarks: [{ sectionSubjectId: 1, obtainedMarks: 101 }],
    }),
  );
  await assert.rejects(
    submit([1], {
      subjectMarks: [{ sectionSubjectId: 1, obtainedMarks: 80, maxMarks: 200 }],
    }),
  );
  const result = await submit([1, 4]);
  assert.equal(result.enrichedMarks.length, 2);
  assert.equal(result.totalMaxMark, 100);
  assert.equal(result.totalObtainedMark, 80);
});
test('overlapping or impossible sections fail preview', async () => {
  const { rows, look } = setup();
  rows[1].sectionId = 1;
  await assert.rejects(look.getBoardSections(1, 2), /overlapping/);
  rows[1].sectionId = 2;
  rows[1].minSubject = 2;
  await assert.rejects(look.getBoardSections(1, 2), /Invalid configuration/);
});
test('renaming and approved aliases preserve codes for both rules', () => {
  const item = slot(1, 'ALT_MATH', {
    boardSection: { section: { code: 'ELECTIVE' } },
  });
  item.subject.equivalentCode = 'MATH';
  const record = {
    educationBoard: { code: 'CBSE', name: 'Renamed board' },
    academicStream: { code: 'SCIENCE', streamName: 'Science' },
    totalMaxMark: 100,
    totalObtainedMark: 80,
    subjectMarks: [{ sectionSubject: item, obtainedMarks: 80, maxMarks: 100 }],
  };
  const before = buildAcademicRuleInputs(record);
  item.subject.subjectName = 'New label';
  assert.deepEqual(buildAcademicRuleInputs(record), before);
  assert.equal(before.subjectMarks.MATH, 160);
  assert.deepEqual(before.subjectsStudied, ['MATH']);
});
test('all rule codes are seeded and conflicting mappings require review', () => {
  const codes = new Set(seed.map((x) => x.subjectCode));
  assert.equal(codes.size, seed.length);
  for (const course of courses)
    for (const code of validateCourseRules(course))
      assert.ok(codes.has(code), code);
  assert.throws(() =>
    validateRule(
      { in: ['Mathematics', { var: 'subjectsStudied' }] },
      'ELIGIBILITY',
    ),
  );
  assert.throws(() =>
    validateRule({ var: 'subjectMarks.Mathematics' }, 'INDEX'),
  );
  assert.throws(
    () => planSubjects([{ ...seed[0], subjectCode: 'CUSTOM' }], seed),
    /Review/,
  );
  assert.deepEqual(planSubjects(seed, seed), { inserts: [], updates: [] });
});

test('admin writes reject overlapping sections and equivalent subjects before insert', async () => {
  const {
    AcademicAdminService,
  } = require('../src/modules/academics/services/academic-admin.service');
  const admin = Object.create(AcademicAdminService.prototype);
  const manager = {
    findOneOrFail: async () => ({
      maxSubject: 2,
      section: { code: 'ELECTIVE' },
    }),
    findBy: async () => [{ sectionId: 1, boardStreamId: null }],
    find: async () => [{ subject: { subjectCode: 'MATH' } }],
  };
  Object.assign(admin, {
    dataSource: { transaction: (fn) => fn(manager) },
    boardRepo: { findOneBy: async () => ({ id: 1 }) },
    sectionRepo: { findBy: async () => [{ id: 1 }] },
    boardStreamRepo: { findBy: async () => [{ streamId: 2, id: 9 }] },
    boardSectionRepo: { findOne: async () => ({ id: 1 }) },
    subjectRepo: {
      findBy: async () => [
        { id: 2, subjectCode: 'BOARD_MATH', equivalentCode: 'MATH' },
      ],
    },
  });
  await assert.rejects(
    admin.addSectionsToBoard(1, { sections: [{ sectionId: 1, streamId: 2 }] }),
    /overlap/,
  );
  await assert.rejects(
    admin.addSubjectsToBoardSection(1, {
      subjects: [{ subjectId: 2, totalMark: 100 }],
    }),
    /equivalent/,
  );
});

test('board and stream migration matches seed codes and checks duplicates before writing', async () => {
  const {
    BoardAndStreamCodes1797900000000,
  } = require('../src/database/migration/1797900000000-BoardAndStreamCodes');
  const boards = require('../src/database/seeds/syllabus/plusTwo/boards/board.seed.json');
  const streams = require('../src/database/seeds/syllabus/plusTwo/streams/stream.seed.json');
  const writes = [];
  const queryRunner = {
    query: async (statement, parameters) => {
      if (statement.startsWith('SELECT')) {
        const records = statement.includes('education_board')
          ? boards
          : streams;
        return records.map((record, position) => ({
          id: position + 1,
          name: record.name ?? record.streamName,
        }));
      }
      writes.push({ statement, parameters });
    },
  };
  const migration = new BoardAndStreamCodes1797900000000();
  await migration.up(queryRunner);
  assert.deepEqual(
    writes
      .filter((write) => write.parameters)
      .map((write) => write.parameters[0]),
    [...boards, ...streams].map((record) => record.code),
  );
  writes.length = 0;
  const duplicateRunner = {
    query: async (statement, parameters) =>
      statement.startsWith('SELECT id, stream_name')
        ? [
            { id: 1, name: 'Science' },
            { id: 2, name: 'SCIENCE' },
          ]
        : queryRunner.query(statement, parameters),
  };
  await assert.rejects(migration.up(duplicateRunner), /duplicate/);
  assert.equal(writes.length, 0);
});

test('section migration keeps the stream-specific elective and refuses mixed mappings before writing', async () => {
  const {
    SectionCode1798000000000,
  } = require('../src/database/migration/1798000000000-SectionCode');
  const migration = new SectionCode1798000000000();
  const writes = [];
  const mappings = [
    { section_id: 1, subject_role: 'ELECTIVE', is_elective: 1 },
  ];
  const queryRunner = {
    query: async (statement, parameters) => {
      if (statement.startsWith('SELECT id'))
        return [
          { id: 1, code: 'PART_3' },
          { id: 2, code: 'SECOND_LANGUAGE' },
        ];
      if (statement.startsWith('SELECT section_id')) return mappings;
      writes.push({ statement, parameters });
    },
  };
  await migration.up(queryRunner);
  assert.deepEqual(
    writes.slice(0, 2).map((write) => write.parameters),
    [
      ['ELECTIVE_PART_3', 1],
      ['ADDITIONAL_LANGUAGE', 2],
    ],
  );
  writes.length = 0;
  mappings.push({ section_id: 1, subject_role: 'OTHER', is_elective: 0 });
  await assert.rejects(migration.up(queryRunner), /conflicting board mappings/);
  assert.equal(writes.length, 0);
});

test('ordinary electives still use the section code', () => {
  const {
    isElectiveSection,
  } = require('../src/modules/academics/services/elective-policy');
  assert.equal(isElectiveSection('ELECTIVE'), true);
  assert.equal(isElectiveSection('ELECTIVE_PART_3'), true);
  assert.equal(isElectiveSection('COMPULSORY_SUBJECT'), false);
});

test('VHSE accepts six qualifying marks without requesting a legacy practical mark', async () => {
  const { rows, look, submit } = setup({ code: 'VHSE', maxMarks: 1200 });
  const sectionCodes = [
    'ENGLISH',
    'ENTREPRENEURSHIP',
    'VOCATIONAL_THEORY',
    'ELECTIVE',
    'VOCATIONAL_PRACTICAL',
  ];
  const subjects = [
    ['ENG'],
    ['ENT'],
    ['THEORY'],
    ['PHY', 'CHEM', 'MATH'],
    ['PRACTICAL'],
  ];
  let subjectId = 0;
  rows.length = 0;
  for (const [position, code] of sectionCodes.entries()) {
    const slots = subjects[position].map((subjectCode) =>
      slot(++subjectId, subjectCode, { totalMark: 200 }),
    );
    rows.push(
      section(position + 1, slots, {
        section: { code },
        minSubject: slots.length,
        maxSubject: slots.length,
      }),
    );
  }
  const visibleSections = await look.getBoardSectionsSubject(1, 2);
  assert.deepEqual(
    visibleSections.map((entry) => entry.section.code),
    sectionCodes.slice(0, 4),
  );
  const totals = { totalMaxMark: 1200, totalObtainedMark: 480 };
  const result = await submit([1, 2, 3, 4, 5, 6], totals);
  assert.equal(result.totalObtainedMark, 480);
  assert.equal(result.totalMaxMark, 1200);
  await assert.rejects(
    submit([1, 2, 3, 4, 5, 6, 7], totals),
    /Invalid subject/,
  );
  await assert.rejects(submit([1, 2, 4, 5, 6], totals), /Invalid selection/);
});

test('English on a 150 mark paper is normalized without rounding to a whole mark', async () => {
  const { rows, submit } = setup();
  rows[0].sectionSubjects = [slot(1, 'ENG', { totalMark: 150 })];
  const result = await submit([1], {
    totalObtainedMark: 130,
    totalMaxMark: 150,
    subjectMarks: [{ sectionSubjectId: 1, obtainedMarks: 130 }],
  });
  assert.equal(result.normalizedEnglishMark, 173.3333333333);
  assert.equal(result.enrichedMarks[0].obtainedMarks, 130);
});
