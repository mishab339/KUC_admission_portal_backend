import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdmissionExit1799300000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE allotments ADD admission_exit JSON NULL',
    );
  }
  async down(queryRunner: QueryRunner) {
    const exits = await queryRunner.query(
      'SELECT id FROM allotments WHERE admission_exit IS NOT NULL LIMIT 1',
    );
    if (exits.length)
      throw new Error(
        'Preserve admission exit records before reverting this migration',
      );
    await queryRunner.query(
      'ALTER TABLE allotments DROP COLUMN admission_exit',
    );
  }
}
