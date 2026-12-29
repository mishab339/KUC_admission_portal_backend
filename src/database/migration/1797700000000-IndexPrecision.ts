import { MigrationInterface, QueryRunner } from 'typeorm';
export class IndexPrecision1797700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(
      'ALTER TABLE applicant_indices ADD computation_request_id VARCHAR(36) NULL, MODIFY total_index DECIMAL(16,10) NULL, MODIFY subject_mark DECIMAL(16,10) NULL',
    );
  }
  async down(queryRunner: QueryRunner) {
    const [unsafeRow] = await queryRunner.query(
      'SELECT 1 FROM applicant_indices WHERE total_index <> ROUND(total_index,2) OR subject_mark <> ROUND(subject_mark,2) OR ABS(total_index) >= 100000 OR ABS(subject_mark) >= 10000 LIMIT 1',
    );
    if (unsafeRow) throw new Error('Rollback would lose index precision');
    await queryRunner.query(
      'ALTER TABLE applicant_indices DROP COLUMN computation_request_id, MODIFY total_index DECIMAL(7,2) NULL, MODIFY subject_mark DECIMAL(6,2) NULL',
    );
  }
}
