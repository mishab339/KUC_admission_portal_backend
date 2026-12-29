import { MigrationInterface, QueryRunner } from 'typeorm';

export class SpotAdmission1799200000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'CREATE TABLE spot_attendance (round_id varchar(36) NOT NULL, college_course_id varchar(36) NOT NULL, application_id varchar(36) NOT NULL, rank_list_run_id varchar(36) NOT NULL, marked_by varchar(36) NOT NULL, marked_at datetime NOT NULL, present tinyint(1) NOT NULL, confirmed_by varchar(36) NULL, confirmed_at datetime NULL, PRIMARY KEY(round_id,college_course_id,application_id))',
    );
    await queryRunner.query(
      'ALTER TABLE allotment_rounds ADD spot_starts_at datetime NULL, ADD spot_ends_at datetime NULL',
    );
  }
  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE spot_attendance');
    await queryRunner.query(
      'ALTER TABLE allotment_rounds DROP COLUMN spot_starts_at, DROP COLUMN spot_ends_at',
    );
  }
}
