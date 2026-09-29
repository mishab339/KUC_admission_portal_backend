import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { runSeeder, SeederOptions } from 'typeorm-extension';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import MainSeeder from '@/database/seeders';
import { join } from 'path';

config({
  path: ['.env.development.local', '.env'],
});

export const dataSourceOptions: DataSourceOptions & SeederOptions = {
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || process.env.DP_PORT || 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [join(__dirname, '/../modules/**/*.entity{.ts,.js}')],
  // migrations: ['src/database/migrations/**/*{.ts,.js}'],
  migrations: [`${__dirname}/migrations/*{.ts,.js}`],
  factories: ['src/database/factories/**/*{.ts,.js}'],
  seeds: [MainSeeder],
  synchronize: true,
  migrationsRun: false,
  logging: process.env.DB_LOGGING === 'true' ? ['query', 'error'] : ['error'],
  logger: 'advanced-console',
  namingStrategy: new SnakeNamingStrategy(),
};

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
