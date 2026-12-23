import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdmissionReporting1798700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE allotments
      ADD cancelled_option_ids JSON NULL,
      ADD reconsideration_requested_at DATETIME NULL,
      ADD college_verified_by VARCHAR(36) NULL`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE allotments
      DROP COLUMN cancelled_option_ids,
      DROP COLUMN reconsideration_requested_at,
      DROP COLUMN college_verified_by`);
  }
}
