import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { join } from 'path';
import { readFile } from 'fs/promises';

export class StatutoryQuota1793968641493 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const statutoryQuotaRepository =
      dataSource.getRepository(GlobalStatutoryQuota);

    const filePath = join(__dirname, 'statutory-quota.seed.json');
    const rawData = await readFile(filePath, 'utf-8');
    const statutoryQuotaData: Record<string, any>[] = JSON.parse(rawData);

    for(const quota of statutoryQuotaData){
        await statutoryQuotaRepository.upsert(
            statutoryQuotaRepository.create(quota),['quotaCategory']
        )
    }

    console.log(`Successfully seeded ${statutoryQuotaData.length} statutory quotas.`);
  }
}
