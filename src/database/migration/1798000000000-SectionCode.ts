import { MigrationInterface, QueryRunner } from 'typeorm';

export class SectionCode1798000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    const sections = await queryRunner.query(
      'SELECT id, section_code AS code FROM section',
    );
    const mappings = await queryRunner.query(
      'SELECT section_id, subject_role, is_elective, evaluation_subject_count FROM board_section',
    );
    const usedCodes = new Set<string>();
    const changes: { id: number; code: string }[] = [];
    // Validate all board mappings before changing either table.
    for (const section of sections) {
      const previousCode = section.code;
      let code = previousCode;
      if (code === 'SECOND_LANGUAGE') code = 'ADDITIONAL_LANGUAGE';
      if (code === 'ELECTIVE_SUBJECT') code = 'ELECTIVE';
      const roles = new Set<string>();
      for (const mapping of mappings) {
        if (mapping.section_id !== section.id) continue;
        const elective = Boolean(mapping.is_elective);
        const role = mapping.subject_role;
        if (
          (role && (role === 'ELECTIVE') !== elective) ||
          (!elective && mapping.evaluation_subject_count != null)
        ) {
          throw new Error(
            'Conflicting elective settings for section ' + previousCode,
          );
        }
        roles.add(elective ? 'ELECTIVE' : role || 'UNSPECIFIED');
      }
      if (roles.size > 1)
        throw new Error(
          'Split conflicting board mappings for section ' + previousCode,
        );
      const [role] = roles;
      const electiveCode = code === 'ELECTIVE' || code.startsWith('ELECTIVE_');
      if (role === 'ELECTIVE') {
        if (!electiveCode) code = 'ELECTIVE_' + code;
      } else if (role && electiveCode) {
        throw new Error('Review non-elective mapping for ' + previousCode);
      } else if (role && role !== 'OTHER' && role !== 'UNSPECIFIED') {
        code = role;
      }
      if (
        !/^[A-Z][A-Z0-9_]{0,49}$/.test(code) ||
        usedCodes.has(code) ||
        sections.some(
          (other: { code: string; id: number }) =>
            other.id !== section.id && other.code === code,
        )
      ) {
        throw new Error('Review invalid or duplicate section code ' + code);
      }
      usedCodes.add(code);
      if (code !== previousCode) changes.push({ id: section.id, code });
    }
    for (const change of changes) {
      await queryRunner.query(
        'UPDATE section SET section_code = ? WHERE id = ?',
        [change.code, change.id],
      );
    }
    await queryRunner.query(
      'ALTER TABLE section CHANGE COLUMN section_code code VARCHAR(50) NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE board_section DROP COLUMN subject_role, DROP COLUMN is_elective',
    );
  }

  async down() {
    throw new Error(
      'Restore the pre-migration backup to recover original section codes and per-board roles.',
    );
  }
}
