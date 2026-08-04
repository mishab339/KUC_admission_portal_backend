import { Logger } from '@nestjs/common';
import { fstat } from 'fs';
import * as fs from 'node:fs';
import path from 'path';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { State } from '../../../modules/location/entities/state.entity';
import { District } from '../../../modules/location/entities/district.entity';
// import { StateEntity } from '../../../modules/master/entities/states.entity';
// import { DistrictEntity } from '../../../modules/master/entities/district.entity';

export default class StateAndDistrictSeeder implements Seeder {
  private readonly logger = new Logger(StateAndDistrictSeeder.name);
  public async run(dataSource: DataSource): Promise<void> {
    this.logger.log(
      'Starting Indian geographical metadata seeding optimization runtime...',
    );

    const stateRepo = dataSource.getRepository(State);
    const districtRepo = dataSource.getRepository(District);

    const jsonPath = path.join(__dirname, 'states-and-districts.json');
    const rawData = fs.readFileSync(jsonPath, 'utf-8');
    // const {
    //   states,
    // }: { states: Array<{ state: string; districts: string[] }> } =
    //   JSON.parse(rawData);

    const { states } = JSON.parse(rawData) as {
      states: Array<{ state: string; districts: string[] }>;
    };

    for (const entry of states) {
      const state = await stateRepo.findOne({
        where: { stateName: entry.state },
      });
      if (!state) {
        const states = stateRepo.create({
          stateName: entry.state,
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
            .into(District)
            .values(districtEntries)
            .orIgnore()
            .execute();
        }

        this.logger.log('[SEED] District Master Data successfully compiled.');
      }
    }
  }
}
