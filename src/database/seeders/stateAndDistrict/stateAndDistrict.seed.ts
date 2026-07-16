import { Logger } from '@nestjs/common';
import { fstat } from 'fs';
import * as fs from 'node:fs';
import path from 'path';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { StateEntity } from '../../../modules/master/entities/states.entity';
import { DistrictEntity } from '../../../modules/master/entities/district.entity';

export default class StateAndDistrictSeeder implements Seeder {
  private readonly logger = new Logger(StateAndDistrictSeeder.name);
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    this.logger.log(
      'Starting Indian geographical metadata seeding optimization runtime...',
    );

    const stateRepo = dataSource.getRepository(StateEntity);
    const districtRepo = dataSource.getRepository(DistrictEntity);

    const jsonPath = path.join(__dirname, 'states-and-districts.json');
    const rawData = fs.readFileSync(jsonPath, 'utf-8');
    const geoData: Array<{ stateName: string; districts: string[] }> =
      JSON.parse(rawData);

    for (const entry of geoData) {
      const state = await stateRepo.findOne({
        where: { stateName: entry.stateName },
      });
      if (!state) {
        const states = stateRepo.create({
          stateName: entry.stateName,
        });

        const savedState = await stateRepo.save(states);
        this.logger.log(`[SEED] Created State: ${savedState.stateName}`);
        if (entry.districts && entry.districts.length > 0) {
          const districtEntries = entry.districts.map((name) => {
            return {
              districtName: name,
              stateId: savedState.id,
            };
          });
          
          await dataSource
            .createQueryBuilder()
            .insert()
            .into(DistrictEntity)
            .values(districtEntries)
            .orIgnore()
            .execute();
        }

        this.logger.log('[SEED] District Master Data successfully compiled.');
      }
    }
  }
}
