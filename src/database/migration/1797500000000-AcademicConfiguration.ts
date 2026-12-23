import { MigrationInterface, QueryRunner } from 'typeorm';
export class AcademicConfiguration1797500000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(
      'ALTER TABLE academic_stream ADD COLUMN is_active tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE board_stream ADD COLUMN is_active tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE board_section ADD COLUMN is_required tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE board_section ADD COLUMN subject_role varchar(32) NULL',
    );
    await runner.query(
      'ALTER TABLE board_section ADD COLUMN is_active tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE section_subject ADD COLUMN is_compulsory tinyint NOT NULL DEFAULT false',
    );
    await runner.query(
      'ALTER TABLE section_subject ADD COLUMN include_in_qualifying_total tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE section_subject ADD COLUMN include_in_eligibility tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE section_subject ADD COLUMN include_in_index tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'ALTER TABLE section_subject ADD COLUMN is_active tinyint NOT NULL DEFAULT true',
    );
    await runner.query('ALTER TABLE subjects ADD COLUMN group_codes json NULL');
    await runner.query(
      'ALTER TABLE subjects ADD COLUMN equivalent_code varchar(20) NULL',
    );
    await runner.query(
      'ALTER TABLE subjects ADD COLUMN is_active tinyint NOT NULL DEFAULT true',
    );
    await runner.query(
      'UPDATE board_section SET is_required=false WHERE min_subject=0',
    );
  }
  async down(runner: QueryRunner) {
    await runner.query('ALTER TABLE subjects DROP COLUMN is_active');
    await runner.query('ALTER TABLE subjects DROP COLUMN equivalent_code');
    await runner.query('ALTER TABLE subjects DROP COLUMN group_codes');
    await runner.query('ALTER TABLE section_subject DROP COLUMN is_active');
    await runner.query(
      'ALTER TABLE section_subject DROP COLUMN include_in_index',
    );
    await runner.query(
      'ALTER TABLE section_subject DROP COLUMN include_in_eligibility',
    );
    await runner.query(
      'ALTER TABLE section_subject DROP COLUMN include_in_qualifying_total',
    );
    await runner.query('ALTER TABLE section_subject DROP COLUMN is_compulsory');
    await runner.query('ALTER TABLE board_section DROP COLUMN is_active');
    await runner.query('ALTER TABLE board_section DROP COLUMN subject_role');
    await runner.query('ALTER TABLE board_section DROP COLUMN is_required');
    await runner.query('ALTER TABLE board_stream DROP COLUMN is_active');
    await runner.query('ALTER TABLE academic_stream DROP COLUMN is_active');
  }
}
