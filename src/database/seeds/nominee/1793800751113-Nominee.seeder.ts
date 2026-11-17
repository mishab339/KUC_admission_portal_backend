import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import path from 'path';
import * as fs from 'fs/promises';
import { ConflictException } from '@nestjs/common';

export class NomineeSeeder1793800751113 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const nomineeRepository = dataSource.getRepository(Nominee);
    const filePath = path.join(__dirname, './nominee.seed.json');
    const rawData = await fs.readFile(filePath, 'utf-8');
    const nomineeData: Record<string, any>[] = JSON.parse(rawData);

    console.log(nomineeData)
    
    for (const nominee of nomineeData) {
      await nomineeRepository.upsert(nomineeRepository.create(nominee),['code']);
    }
    console.log(
      `Successfully seeded ${nomineeData.length} Nominee Categories from JSON.`,
    );
  }
}
