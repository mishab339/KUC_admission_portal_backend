import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { join } from 'path';
import { readFile } from 'fs/promises';
import { Religion } from '@/modules/reservation/entities/religion.entity';

export class ReligionSeeder1794568706122 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const religionRepo = dataSource.getRepository(Religion);

    const path = join(__dirname, './religion.seed.json');
    const rawData = await readFile(path, 'utf-8');
    const religionData: Record<string, any>[] = JSON.parse(rawData);

    for (const data of religionData) {
      await religionRepo.upsert(religionRepo.create(data), ['code']);
    }

    console.log(`Seeded ${religionData.length} religions.`);
  }
}
