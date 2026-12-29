import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { join } from 'path';
import { readFile } from 'fs/promises';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';

export class ReservationCategorySeeder1794570553684 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const categoryRepo = dataSource.getRepository(ReservationCategory);

    const path = join(__dirname, './reservation-category-latest.seed.json');
    const rawData = await readFile(path, 'utf-8');
    const categoryData: Record<string, any>[] = JSON.parse(rawData);

    for (const data of categoryData) {
      await categoryRepo.upsert(categoryRepo.create({ ...data, religionId: data.religion_id, isActive: data.is_active }), ['code']);
    }

    console.log(`Seeded ${categoryData.length} categories.`);
  }
}
