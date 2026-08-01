// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import {
  Seeder,
  SeederFactoryManager,
  runSeeder,
  runSeeders,
} from 'typeorm-extension';
import AdminSeeder from './admin/admin.seed';
import StateAndDistrictSeeder from './stateAndDistrict/stateAndDistrict.seed';
import ReligionCastSeeder from './religionCast/religionCast.seeder';
import AcademicMasterSeeder from './academicMaster/academic-master.seeder';

export default class MainSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await runSeeder(dataSource, AdminSeeder);
      await runSeeder(dataSource, StateAndDistrictSeeder);
      await runSeeder(dataSource, ReligionCastSeeder);
      await runSeeder(dataSource, AcademicMasterSeeder);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    console.log('✅ MainSeeder Completed: All pipelines finished.');
  }
}
