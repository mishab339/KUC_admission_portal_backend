// src/database/seeds/section.seeder.ts
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Section } from '../../../../../modules/academics/entities/plusTwo/section.entity';
import * as path from 'path';
import * as fs from 'fs/promises';

export default class SectionSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const repository = dataSource.getRepository(Section);
    const jsonPath = path.join(__dirname, './section.json');
    const rawData = await fs.readFile(jsonPath, 'utf-8');
    const sectionData: Record<string, any>[] = JSON.parse(rawData);

    await repository
      .createQueryBuilder()
      .insert()
      .into(Section)
      .values(sectionData)
      .orIgnore() // Ignores duplicate unique keys on MySQL
      .updateEntity(false)
      .execute();
  }
}
