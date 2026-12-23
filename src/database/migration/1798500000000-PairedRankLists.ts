import { MigrationInterface, QueryRunner } from 'typeorm';

export class PairedRankLists1798500000000 implements MigrationInterface {
  private readonly lists = ['general_rank_list', 'category_rank_list'];
  async up(queryRunner: QueryRunner) {
    for (const table of this.lists) {
      await queryRunner.query(
        `ALTER TABLE ${table} MODIFY index_total DECIMAL(16,10) NOT NULL, MODIFY subject_mark DECIMAL(16,10) NOT NULL, MODIFY english_mark DECIMAL(16,10) NOT NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE ${table}_runs ADD approved_by VARCHAR(36) NULL`,
      );
      // Old independent runs cannot be treated as a reviewed pair.
      await queryRunner.query(
        `UPDATE ${table}_runs SET status='superseded' WHERE status IN ('completed','pending','running')`,
      );
    }
  }
  async down(queryRunner: QueryRunner) {
    for (const table of this.lists) {
      const [unsafe] = await queryRunner.query(
        `SELECT 1 FROM ${table} WHERE index_total<>ROUND(index_total,2) OR subject_mark<>ROUND(subject_mark,2) OR english_mark<>ROUND(english_mark,2) OR ABS(index_total)>=100000 OR ABS(subject_mark)>=10000 OR ABS(english_mark)>=10000 LIMIT 1`,
      );
      if (unsafe) throw new Error('Rollback would lose rank precision');
    }
    for (const table of this.lists) {
      await queryRunner.query(
        `ALTER TABLE ${table} MODIFY index_total DECIMAL(7,2) NOT NULL, MODIFY subject_mark DECIMAL(6,2) NOT NULL, MODIFY english_mark DECIMAL(6,2) NOT NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE ${table}_runs DROP COLUMN approved_by`,
      );
    }
  }
}
