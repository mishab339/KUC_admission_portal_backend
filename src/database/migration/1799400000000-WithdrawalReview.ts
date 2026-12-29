import { MigrationInterface, QueryRunner } from 'typeorm';
export class WithdrawalReview1799400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE allotments ADD withdrawal_request JSON NULL',
    );
  }
  async down(queryRunner: QueryRunner) {
    const requests = await queryRunner.query(
      'SELECT id FROM allotments WHERE withdrawal_request IS NOT NULL LIMIT 1',
    );
    if (requests.length)
      throw new Error('Preserve withdrawal requests before reverting');
    await queryRunner.query(
      'ALTER TABLE allotments DROP COLUMN withdrawal_request',
    );
  }
}
