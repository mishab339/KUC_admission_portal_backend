import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import AdminSeeder from './admin/admin.seed';

export default class MainSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    console.log('🚀 MainSeeder Running');

    
    await new AdminSeeder().run(dataSource, null as any);
  }
}
