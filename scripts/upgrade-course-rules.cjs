// Use the TypeORM entities without bootstrapping Nest or auto-synchronizing schema.
const { isDeepStrictEqual: equal } = require('node:util');
const courseSeeds = require('../src/database/seeds/course/course.seed.json');
const changes = require('../docs/course-rule-changes.json');
const {
  validateCourseRules,
} = require('../src/modules/rules/validation/course-logic');
const {
  globalRulesDataset,
} = require('../src/database/seeds/rule/global-rule.seeder');
const {
  GlobalRuleSet,
} = require('../src/modules/rules/entities/global-rule-set.entity');
const { Course } = require('../src/modules/courses/entities/course.entity');
const {
  GlobalRule,
} = require('../src/modules/rules/entities/global-rule.entity');

const {
  Subject,
} = require('../src/modules/academics/entities/plusTwo/academic-subject.entity');
const {
  planSubjects,
} = require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seeder');
const seed = require('../src/database/seeds/syllabus/plusTwo/subjects/subject.seed.json');


function plan(rows, sets, subjects = seed) {
  if (sets.length !== 1) throw Error('Expected one active global rule set');
  const updates = [];
  for (const row of rows) {
    const change = changes.find((c) => c.courseCode === row.courseCode);
    const patch = {};
    if (change)
      for (const [key, next] of Object.entries(change.after)) {
        if (equal(row[key], next)) continue;
        if (
          key === 'eligibilityRule' &&
          change.previousEligibilityRules?.some((previousRule) =>
            equal(row[key], previousRule),
          )
        ) {
          patch[key] = next;
          continue;
        }
        if (
          !equal(row[key], change.before[key]) &&
          !(
            Object.hasOwn(change.intermediate ?? {}, key) &&
            equal(row[key], change.intermediate[key])
          )
        )
          throw Error(
            'Custom ' + key + ' on ' + row.courseCode + ' requires review',
          );
        patch[key] = next;
      }
    const configuredSubject = courseSeeds.find(
      (course) => course.courseCode === row.courseCode,
    )?.tieBreakerSubjectName;
    if (!row.tieBreakerSubjectName && configuredSubject)
      patch.tieBreakerSubjectName = configuredSubject;
    if (row.tieBreakerSubjectName) {
      const value = row.tieBreakerSubjectName.trim().toUpperCase();
      const match =
        subjects.find((s) => s.subjectCode === value) ??
        subjects.find((s) => s.subjectName.toUpperCase() === value);
      if (!match) throw Error('Unknown tie-breaker ' + value);
      const code = match.equivalentCode ?? match.subjectCode;
      if (row.tieBreakerSubjectName !== code)
        patch.tieBreakerSubjectName = code;
    }
    for (const code of validateCourseRules({ ...row, ...patch })) {
      if (
        !subjects.some(
          (s) =>
            s.subjectCode === code && !s.equivalentCode && s.isActive !== false,
        )
      )
        throw Error('Unknown or inactive subject ' + code);
    }
    if (Object.keys(patch).length)
      updates.push({ entity: Course, id: row.id, key: row.courseCode, patch });
  }
  for (const rule of sets[0].rules) {
    if (rule.ruleKey === 'WAYANAD_ST_WEIGHTAGE' && rule.isActive) {
      const currentCondition = globalRulesDataset.find(
        (globalRule) => globalRule.ruleKey === rule.ruleKey,
      ).condition;
      const previousCondition = {
        and: [
          { '==': [{ var: 'category' }, 'ST'] },
          { '==': [{ var: 'districtId' }, 306] },
          { '==': [{ var: 'collegeDistrict' }, 306] },
        ],
      };
      if (!equal(rule.condition, currentCondition)) {
        if (!equal(rule.condition, previousCondition))
          throw Error('Custom Wayanad condition requires review');
        updates.push({
          entity: GlobalRule,
          id: rule.id,
          key: rule.ruleKey,
          patch: { condition: currentCondition },
        });
      }
    }
    if (
      rule.ruleType !== 'RELAXATION' ||
      rule.condition != null ||
      !rule.isActive
    )
      continue;
    const seed = globalRulesDataset.find(
      (x) => x.ruleType === rule.ruleType && x.ruleKey === rule.ruleKey,
    );
    if (!seed?.condition) throw Error('Unknown relaxation ' + rule.ruleKey);
    updates.push({
      entity: GlobalRule,
      id: rule.id,
      key: rule.ruleKey,
      patch: { condition: seed.condition },
    });
  }
  return updates;
}
module.exports = { plan };

async function main() {
  const apply = process.argv.includes('--apply');
  if (!process.env.DB_NAME || !process.env.DB_HOST || !process.env.DB_USER)
    throw Error(
      'Export explicit DB_HOST, DB_NAME, DB_USER and connection credentials before running',
    );
  const db = require('../src/database/data-source').default;
  if (
    apply &&
    process.argv[process.argv.indexOf('--apply') + 1] !== db.options.database
  )
    throw Error('Supply the intended database name after --apply');
  await db.initialize();
  try {
    await db.transaction('SERIALIZABLE', async (manager) => {
      const rows = await manager.find(Course, { where: { courseType: 'ug' } });
      if (!rows.length) throw Error('No UG courses found');
      const existing = await manager.find(Subject);
      const changes = planSubjects(existing, seed);
      const subjects = [
        ...changes.inserts,
        ...existing.map((x) => ({
          ...x,
          ...changes.updates.find((y) => y.id === x.id)?.patch,
        })),
      ];
      console.log(
        'Subject inserts',
        changes.inserts.map((x) => x.subjectCode),
        'Subject updates',
        changes.updates,
      );
      const updates = plan(
        rows,
        await manager.find(GlobalRuleSet, {
          where: { isActive: true },
          relations: { rules: true },
        }),
        subjects,
      );
      console.log(
        apply ? 'Apply' : 'Dry run',
        db.options.database,
        updates.map((x) => x.key),
      );
      if (!apply) return;
      for (const subject of changes.inserts)
        await manager.insert(Subject, subject);
      for (const u of changes.updates)
        await manager.update(Subject, u.id, u.patch);
      for (const u of updates) await manager.update(u.entity, u.id, u.patch);
    });
  } finally {
    await db.destroy();
  }
}
if (require.main === module)
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
