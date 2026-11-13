import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { join } from 'path';
import { readFile } from 'fs/promises';
import { Caste } from '@/modules/reservation/entities/caste.entity';

export class CastSeeder1794570692222 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const casteRepo = dataSource.getRepository(Caste);

    const path = join(__dirname, './caste.seed.json');
    const rawData = await readFile(path, 'utf-8');
    const casteData: Record<string, any>[] = JSON.parse(rawData);

    for (const data of casteData) {
      const caste = casteRepo.create(data);
      console.log(caste);
      await casteRepo.upsert(caste, ['name', 'categoryId', 'religionId']);
    }

    console.log(`Seeded ${casteData.length} castes.`);
  }
}
