// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import { Seeder, runSeeder } from 'typeorm-extension';
import AdminSeeder from './admin/admin.seed';
import StateAndDistrictSeeder from './stateAndDistrict/stateAndDistrict.seed';

export default class MainSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');

    // Executes seeders securely without type hacking
    await runSeeder(dataSource, AdminSeeder);
    await runSeeder(dataSource, StateAndDistrictSeeder);
    
    console.log('✅ MainSeeder Completed: All pipelines finished.');
  }
}