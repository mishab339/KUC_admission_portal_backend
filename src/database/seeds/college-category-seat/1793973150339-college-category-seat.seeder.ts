import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { join } from 'path';
import { readFile } from 'fs/promises';

export class CollegeCategorySeatSeeder1793973150339 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const collegeCategorySeatRepository = dataSource.getRepository(
      CollegeCategorySeatDistribution,
    );

    const filePath = join(__dirname, 'college-category-seat-distributions.seed.json');
    const rawData = await readFile(filePath, 'utf-8');
    const collegeCategorySeatData: Record<string, any>[] = JSON.parse(rawData);

    for (const distribution of collegeCategorySeatData) {
      await collegeCategorySeatRepository.upsert(
        collegeCategorySeatRepository.create(distribution),
        ['collegeCategory', 'communityCategory', 'academicYear'],
      );
    }

    console.log(
      `Successfully seeded ${collegeCategorySeatData.length} college category seat distributions.`,
    );
  }
}
