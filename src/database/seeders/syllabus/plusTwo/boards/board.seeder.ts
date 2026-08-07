// src/database/seeds/education-board.seeder.ts
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { EducationBoard } from '../../../../../modules/academics/entities/plusTwo/education-board.entity';
import * as path from 'path';
import * as fs from 'fs/promises';

export default class EducationBoardSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const repository = dataSource.getRepository(EducationBoard);
    const jsonPath = path.join(__dirname, './board.json');
    const rawData = await fs.readFile(jsonPath, 'utf-8');
    const boardData: Record<string, any>[] = JSON.parse(rawData);

    await repository
      .createQueryBuilder()
      .insert()
      .into(EducationBoard)
      .values(boardData)
      .orIgnore() // Prevents MySQL unique constraint errors on duplicate runs
      .updateEntity(false)
      .execute();
  }
}
