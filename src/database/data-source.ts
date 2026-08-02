import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { SeederOptions } from 'typeorm-extension';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { User } from '../modules/users/entities/user.entity';
config({
  path: ['.env.development.local'],
});

export const AppDataSource = new DataSource({
  type: 'mysql',

  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || process.env.DP_PORT || 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: ['src/**/*.entity{.ts,.js}'],
  migrations: ['dist/database/migrations/*.js'],
  synchronize: true,
  logging: false,

  namingStrategy: new SnakeNamingStrategy(),

  /*
   |--------------------------------------------------------------------------
   | Seeder Configuration
   |--------------------------------------------------------------------------
   */

  seeds: ['src/database/seeders/index.ts'],

  factories: ['src/database/factories/**/*{.ts,.js}'],
} as DataSourceOptions & SeederOptions);
