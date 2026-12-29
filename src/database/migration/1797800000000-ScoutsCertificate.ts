import { MigrationInterface, QueryRunner } from 'typeorm';
export class ScoutsCertificate1797800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_reservation ADD has_rajyamudra_or_nanmamudra TINYINT(1) NOT NULL DEFAULT 0',
    );
  }
  async down(queryRunner: QueryRunner) {
    const [claim] = await queryRunner.query(
      'SELECT 1 FROM applicant_reservation WHERE has_rajyamudra_or_nanmamudra = 1 LIMIT 1',
    );
    if (claim)
      throw new Error(
        'Back up and reconcile Scouts certificate claims before rollback',
      );
    await queryRunner.query(
      'ALTER TABLE applicant_reservation DROP COLUMN has_rajyamudra_or_nanmamudra',
    );
  }
}
