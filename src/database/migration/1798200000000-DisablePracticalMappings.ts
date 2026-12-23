import { MigrationInterface, QueryRunner } from 'typeorm';

export class DisablePracticalMappings1798200000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      UPDATE board_section mapping
      JOIN education_board board ON board.id = mapping.board_id
      JOIN section section_record ON section_record.id = mapping.section_id
      SET mapping.is_active = 0
      WHERE board.code = 'VHSE' AND section_record.code = 'VOCATIONAL_PRACTICAL'
    `);
  }

  async down() {
    // Keep disabled mappings inactive. Some may have been inactive before migration.
  }
}
