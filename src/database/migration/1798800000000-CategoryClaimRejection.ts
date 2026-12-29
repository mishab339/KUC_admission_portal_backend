import { MigrationInterface, QueryRunner } from 'typeorm';

export class CategoryClaimRejection1798800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_reservation ADD is_category_claim_rejected TINYINT(1) NOT NULL DEFAULT 0',
    );
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_reservation DROP COLUMN is_category_claim_rejected',
    );
  }
}
