import { MigrationInterface, QueryRunner } from 'typeorm';

export class RoundConversionSettings1799000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE allotment_rounds
      ADD enable_sc_st_interchange TINYINT(1) NOT NULL DEFAULT 0,
      ADD enable_sebc_redistribution TINYINT(1) NOT NULL DEFAULT 0,
      ADD enable_reservation_conversion TINYINT(1) NOT NULL DEFAULT 0`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE allotment_rounds
      DROP COLUMN enable_sc_st_interchange,
      DROP COLUMN enable_sebc_redistribution,
      DROP COLUMN enable_reservation_conversion`);
  }
}
