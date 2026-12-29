import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReservationConversion1798900000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE allotment_rounds ADD notification_reference VARCHAR(255) NULL',
    );
    await queryRunner.query(
      'ALTER TABLE colleges ADD managing_community_caste_ids JSON NULL',
    );
    await queryRunner.query(
      'ALTER TABLE allotments ADD converted_from_quota VARCHAR(50) NULL',
    );
  }
  async down(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE allotments DROP COLUMN converted_from_quota',
    );
    await queryRunner.query(
      'ALTER TABLE colleges DROP COLUMN managing_community_caste_ids',
    );
    await queryRunner.query(
      'ALTER TABLE allotment_rounds DROP COLUMN notification_reference',
    );
  }
}
