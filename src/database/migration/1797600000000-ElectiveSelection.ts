import { MigrationInterface, QueryRunner } from 'typeorm';
export class ElectiveSelection1797600000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    // Refuse to silently expand the subject set where legacy exclusions were configured.
    const [legacy] = await runner.query(
      'SELECT COUNT(*) AS n FROM section_subject WHERE include_in_eligibility = 0 OR include_in_index = 0',
    );
    if (Number(legacy.n) > 0)
      throw new Error(
        'Review legacy subject exclusions before enabling shared eligibility and index inputs',
      );
    await runner.query(
      'ALTER TABLE board_section ADD COLUMN evaluation_subject_count INT NULL',
    );
  }
  async down(runner: QueryRunner) {
    await runner.query(
      'ALTER TABLE board_section DROP COLUMN evaluation_subject_count',
    );
  }
}
