import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { SeederOptions } from 'typeorm-extension';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import MainSeeder from '@/database/seeds';
import { join, resolve, sep } from 'path';
const toGlobPath = (path: string) => path.split(sep).join('/');

config({
  path: ['.env.development.local', '.env'],
});

export const dataSourceOptions: DataSourceOptions & SeederOptions = {
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [toGlobPath(resolve(__dirname, '../modules/**/*.entity{.ts,.js}'))],
  migrations: [toGlobPath(resolve(__dirname, 'migration/**/*{.ts,.js}'))],
  factories: [toGlobPath(join(__dirname, 'factories/**/*{.ts,.js}'))],
  seeds: [toGlobPath(join(__dirname, 'seeds/**/*.seeder{.ts,.js}'))],
  // seeds: [MainSeeder],
  synchronize: false,
  migrationsRun: false,
  logging: process.env.DB_LOGGING === 'true' ? ['query', 'error'] : ['error'],
  logger: 'advanced-console',
  namingStrategy: new SnakeNamingStrategy(),
};

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
