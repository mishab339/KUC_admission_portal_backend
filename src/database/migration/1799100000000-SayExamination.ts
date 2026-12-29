import { MigrationInterface, QueryRunner } from 'typeorm';

export class SayExamination1799100000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_academic ADD is_say_examination TINYINT(1) NOT NULL DEFAULT 0',
    );
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_academic DROP COLUMN is_say_examination',
    );
  }
}
