import { MigrationInterface, QueryRunner } from 'typeorm';

export class SingleTranscript1798100000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    const [requiresReview] = await queryRunner.query(`
      SELECT mapping.id
      FROM board_section mapping
      JOIN section_subject subject ON subject.board_section_id = mapping.id
      JOIN applicant_subject_marks mark ON mark.section_subject_id = subject.id
      WHERE mapping.evaluation_subject_count IS NOT NULL
      GROUP BY mapping.id, mapping.evaluation_subject_count, mark.academic_summary_id
      HAVING COUNT(*) <> mapping.evaluation_subject_count
      LIMIT 1
    `);
    if (requiresReview)
      throw new Error(
        'Review existing extra electives in board section ' +
          requiresReview.id +
          ' before switching to one transcript',
      );
    await queryRunner.query(`
      UPDATE board_section
      SET min_subject = evaluation_subject_count, max_subject = evaluation_subject_count
      WHERE evaluation_subject_count IS NOT NULL
    `);
    await queryRunner.query(
      'ALTER TABLE board_section DROP COLUMN evaluation_subject_count',
    );
  }

  async down() {
    throw new Error(
      'Restore the pre-migration backup to recover previous elective limits.',
    );
  }
}
