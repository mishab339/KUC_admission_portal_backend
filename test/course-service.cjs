require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CourseService } = require('../src/modules/courses/courses.service');

const course = {
  id: 'one',
  courseCode: 'BSW',
  isActive: true,
  isInCap: true,
  isAdmissionOpen: true,
  eligibilityRule: true,
  indexRule: { var: 'totalMarksObtained' },
};

test('AI creation preserves supplied rules and validates the generated index before saving', async () => {
  const input = {
    ...course,
    indexRule: undefined,
    indexCalculationDescription: 'Total marks',
    eligibilityDescription: 'Pass',
  };
  const repository = {
    findOneBy: async () => null,
    create: (values) => values,
    save: async (values) => values,
  };
  const service = new CourseService(repository, {
    generateJson: async () => course.indexRule,
  });
  const created = await service.createWithAI(input, 'admin');
  assert.deepEqual(created.indexRule, course.indexRule);
  assert.equal(created.eligibilityRule, true);
  assert.equal(input.indexRule, undefined);
  assert.equal(created.createdBy, 'admin');
  await assert.rejects(
    service.create({
      ...course,
      indexRule: { var: 'relaxedAggregatePercent' },
    }),
    /only allowed/,
  );
});

test('duplicate codes and invalid restorations stop before save', async () => {
  const repository = {
    findOne: async () => ({ ...course }),
    findOneBy: async (criteria) =>
      criteria.courseCode
        ? { id: 'other' }
        : { ...course, isActive: false, indexRule: null },
    save: async () => assert.fail('unexpected save'),
  };
  const service = new CourseService(repository);
  await assert.rejects(service.create(course), { status: 409 });
  await assert.rejects(service.update('one', { courseCode: 'TAKEN' }), {
    status: 409,
  });
  await assert.rejects(service.restore('one'), { status: 400 });
});

test('course statistics keep the existing response fields and numeric totals', async () => {
  const query = {
    select() {
      return this;
    },
    addSelect() {
      return this;
    },
    where() {
      return this;
    },
    groupBy() {
      return this;
    },
    getRawMany: async () => [
      { type: 'ug', count: '3', active: '2', admissionOpen: '1', inCap: '2' },
      { type: 'pg', count: '2', active: '2', admissionOpen: '2', inCap: '1' },
    ],
  };
  const service = new CourseService({ createQueryBuilder: () => query });
  assert.deepEqual(await service.getStatistics(), {
    total: 5,
    active: 4,
    inActive: 1,
    isAdmissionOpen: 3,
    isInCapCourses: 3,
    byType: [
      { type: 'ug', count: '3' },
      { type: 'pg', count: '2' },
    ],
  });
});

test('course listing rejects unsupported sorting and invalid pagination', async () => {
  const repository = {
    metadata: { columns: [{ propertyName: 'createdAt' }] },
    createQueryBuilder: () => ({ where() {} }),
  };
  const service = new CourseService(repository);
  for (const filters of [
    { sortBy: 'unknown' },
    { sortOrder: 'invalid' },
    { page: 0 },
    { limit: 0 },
  ]) {
    await assert.rejects(service.findAll(filters), { status: 400 });
  }
});
