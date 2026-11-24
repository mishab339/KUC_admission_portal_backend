import { CollegeType } from '@/modules/colleges/entities/college-type.entity';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';

export class CollegeTypeSeeder1795524288934 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const collegeTypeRepo = dataSource.getRepository(CollegeType);

    const path = join(__dirname, './college-type.seed.json');
    const rawData = await readFile(path, 'utf-8');
    const collegeTypeData: Record<string, any>[] = JSON.parse(rawData);

    for (const data of collegeTypeData) {
      const collegeType = collegeTypeRepo.create(data);
      console.log(collegeType);
      await collegeTypeRepo.upsert(collegeType, ['code']);
    }

    console.log(`Seeded ${collegeTypeData.length} college types.`);
  }
}
