import type { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CourseRuleType,
  validateRule,
} from '../../modules/rules/validation/course-logic';

export class MergeElectiveRequirements1798300000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    const courses: {
      id: string;
      eligibility: string | null;
      elective: string;
    }[] = await queryRunner.query(`
      SELECT id, CAST(eligibility_rule AS CHAR) AS eligibility,
        CAST(JSON_EXTRACT(metadata, '$.requiredElectiveRule') AS CHAR) AS elective
      FROM courses
      WHERE JSON_CONTAINS_PATH(metadata, 'one', '$.requiredElectiveRule') = 1
      FOR UPDATE
    `);

    // Check every affected course before writing any changes.
    const updates = courses.map((course) => {
      const elective: unknown = JSON.parse(course.elective);
      const eligibility: unknown =
        course.eligibility === null ? null : JSON.parse(course.eligibility);
      if (elective === null) return { id: course.id, rule: course.eligibility };
      const mergedRule = { and: [elective, eligibility] };
      try {
        validateRule(mergedRule, CourseRuleType.ELIGIBILITY);
      } catch {
        throw new Error(
          'Review eligibility and elective rules for course ' + course.id,
        );
      }
      return { id: course.id, rule: JSON.stringify(mergedRule) };
    });

    for (const update of updates) {
      await queryRunner.query(
        `UPDATE courses SET eligibility_rule = ?,
        metadata = JSON_REMOVE(metadata, '$.requiredElectiveRule') WHERE id = ?`,
        [update.rule, update.id],
      );
    }
  }

  async down() {
    throw new Error(
      'Restore the course backup to recover separate elective rules.',
    );
  }
}
