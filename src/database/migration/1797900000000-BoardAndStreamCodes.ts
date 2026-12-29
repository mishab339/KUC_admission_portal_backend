import { MigrationInterface, QueryRunner } from 'typeorm';

export class BoardAndStreamCodes1797900000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    const boards = await queryRunner.query(
      'SELECT id, name FROM education_board',
    );
    const streams = await queryRunner.query(
      'SELECT id, stream_name AS name FROM academic_stream',
    );

    // Check both sets before MySQL commits any schema changes.
    const boardRows = this.prepareCodes(boards, 'education_board');
    const streamRows = this.prepareCodes(streams, 'academic_stream');
    await this.addCodes(queryRunner, 'education_board', boardRows);
    await this.addCodes(queryRunner, 'academic_stream', streamRows);
  }

  private prepareCodes(rows: { id: number; name: string }[], table: string) {
    const usedCodes = new Set<string>();
    return rows.map(({ id, name }) => {
      let code = name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/_+$/, '');
      if (table === 'education_board') {
        if (code === 'HSE') code = 'KERALA_HSE';
        if (code === 'ISC') code = 'CISCE';
        if (code.startsWith('VHSE')) code = 'VHSE';
      }
      if (!/^[A-Z][A-Z0-9_]{0,49}$/.test(code) || usedCodes.has(code)) {
        throw new Error(
          'Review duplicate or invalid code for ' +
            table +
            ' row ' +
            id +
            ' (' +
            name +
            ')',
        );
      }
      usedCodes.add(code);
      return { id, code };
    });
  }

  private async addCodes(
    queryRunner: QueryRunner,
    table: 'education_board' | 'academic_stream',
    rows: { id: number; code: string }[],
  ) {
    await queryRunner.query(
      'ALTER TABLE ' + table + ' ADD COLUMN code VARCHAR(50) NULL',
    );
    for (const row of rows) {
      await queryRunner.query(
        'UPDATE ' + table + ' SET code = ? WHERE id = ?',
        [row.code, row.id],
      );
    }
    await queryRunner.query(
      'ALTER TABLE ' +
        table +
        ' MODIFY code VARCHAR(50) NOT NULL, ADD UNIQUE (code)',
    );
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE academic_stream DROP COLUMN code');
    await queryRunner.query('ALTER TABLE education_board DROP COLUMN code');
  }
}
