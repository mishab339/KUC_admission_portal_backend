// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import { Seeder, runSeeder, runSeeders } from 'typeorm-extension';
import {AppDataSource} from './../data-source'
import AdminSeeder from './admin/admin.seed';
import StateAndDistrictSeeder from './stateAndDistrict/stateAndDistrict.seed';
import ReligionCastSeeder from './religionCast/religionCast.seeder';
import AcademicMasterSeeder from './academicMaster/academic-master.seeder';

export default class MainSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');
    
    await AppDataSource.initialize()
    // Executes seeders securely without type hacking
    // await runSeeder(dataSource, AdminSeeder);
    // await runSeeder(dataSource, StateAndDistrictSeeder);
    // await runSeeder(dataSource, ReligionCastSeeder);
    // await runSeeder(dataSource, AcademicMasterSeeder);
    await runSeeders(dataSource)

    await AppDataSource.destroy();
    console.log('✅ MainSeeder Completed: All pipelines finished.');
  }
}
