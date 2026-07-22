// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import { Seeder, runSeeder } from 'typeorm-extension';
import AdminSeeder from './admin/admin.seed';
import StateAndDistrictSeeder from './stateAndDistrict/stateAndDistrict.seed';
import ReligionCastSeeder from './religionCast/religionCast.seeder';
import AcademicMasterSeeder from './academicMaster/academic-master.seeder';

export default class MainSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');

    // Executes seeders securely without type hacking
    await runSeeder(dataSource, AdminSeeder);
    await runSeeder(dataSource, StateAndDistrictSeeder);
    await runSeeder(dataSource, ReligionCastSeeder);
    await runSeeder(dataSource, AcademicMasterSeeder);

    console.log('✅ MainSeeder Completed: All pipelines finished.');
  }
}
