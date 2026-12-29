import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizedEnglishMarks1798600000000 implements MigrationInterface {
  private readonly englishScores = `
    FROM applicant_subject_marks marks
    JOIN section_subject slot ON slot.id = marks.section_subject_id
    JOIN subjects subject ON subject.id = slot.subject_id
    WHERE COALESCE(subject.equivalent_code, subject.subject_code) = 'ENG'`;

  async up(queryRunner: QueryRunner) {
    const [invalid] = await queryRunner.query(`
      SELECT marks.academic_summary_id AS academicId
      ${this.englishScores}
      AND marks.academic_summary_id IN (SELECT id FROM applicant_academic WHERE level_type = '12TH')
      GROUP BY marks.academic_summary_id
      HAVING COUNT(*) > 1 OR MIN(marks.max_marks) <= 0
        OR MIN(marks.obtained_marks) < 0 OR MAX(marks.obtained_marks - marks.max_marks) > 0
      LIMIT 1`);

    if (invalid)
      throw new Error(
        'Check English marks for academic record ' + invalid.academicId,
      );

    const [missing] = await queryRunner.query(`
      SELECT academic.id FROM applicant_academic academic
      WHERE academic.level_type = '12TH' AND academic.english_mark IS NOT NULL
        AND NOT EXISTS (SELECT 1 ${this.englishScores}
          AND marks.academic_summary_id = academic.id)
      LIMIT 1`);

    if (missing)
      throw new Error(
        'Missing original English score for academic record ' + missing.id,
      );

    await queryRunner.query(
      'ALTER TABLE applicant_academic MODIFY english_mark DECIMAL(13,10) NULL',
    );
    await queryRunner.query(`
      UPDATE applicant_academic academic
      JOIN (SELECT marks.academic_summary_id, marks.obtained_marks, marks.max_marks
        ${this.englishScores}) english ON english.academic_summary_id = academic.id
      SET academic.english_mark = CAST(english.obtained_marks AS DOUBLE) * 200 / english.max_marks
      WHERE academic.level_type = '12TH'`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`
      UPDATE applicant_academic academic
      JOIN (SELECT marks.academic_summary_id, marks.obtained_marks
        ${this.englishScores}) english ON english.academic_summary_id = academic.id
      SET academic.english_mark = english.obtained_marks
      WHERE academic.level_type = '12TH'`);
    await queryRunner.query(
      'ALTER TABLE applicant_academic MODIFY english_mark INT NULL',
    );
  }
}
