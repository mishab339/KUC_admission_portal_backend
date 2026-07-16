import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { runSeeder, SeederOptions } from 'typeorm-extension';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { User } from '../modules/users/entities/user.entity';
import MainSeeder from './seeders';
config({
  path: ['.env.development.local'],
});

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DP_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [User],
  migrations: ['dist/database/migrations/*.js'],
  synchronize: false,
  logging: false,

  namingStrategy: new SnakeNamingStrategy(),

  /*
   |--------------------------------------------------------------------------
   | Seeder Configuration
   |--------------------------------------------------------------------------
   */

  seeds: [MainSeeder],

  factories: ['src/database/factories/**/*{.ts,.js}'],
} as DataSourceOptions & SeederOptions);

// AppDataSource.initialize().then(async()=>{
//   await AppDataSource.synchronize(true);
//   await runSeeder(AppDataSource,MainSeeder)
//   process.exit(0)
// })