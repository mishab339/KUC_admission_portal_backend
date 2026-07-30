import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { runSeeder, SeederOptions } from 'typeorm-extension';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { User } from '../modules/users/entities/user.entity';
import MainSeeder from './seeders';
import { College } from '../modules/colleges/entities/college.entity';
import { DistrictEntity } from '../modules/master/entities/district.entity';
import { StateEntity } from '../modules/master/entities/states.entity';
import { join } from 'path';
config({
  path: ['.env.development.local'],
});

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [join(__dirname, '/../modules/**/*.entity{.ts,.js}')],
  migrations: [join(__dirname, '/migrations/*{.ts,.js}')],
  seeds:[join(__dirname,'/seeders/*{.ts,.js}')],
  synchronize: false,
  logging: ['query', 'error'],

  namingStrategy: new SnakeNamingStrategy(),

  /*
   |--------------------------------------------------------------------------
   | Seeder Configuration
   |--------------------------------------------------------------------------
   */

  // seeds: [MainSeeder],

  factories: ['src/database/factories/**/*{.ts,.js}'],
} as DataSourceOptions & SeederOptions);

// AppDataSource.initialize()
//   .then(() => {
//     console.log('Initialized!');
//     console.log(AppDataSource.entityMetadatas.map(e => e.name));
//     process.exit(0);
//   })
//   .catch(err => {
//     console.error(err);
//   });

// AppDataSource.initialize().then(async()=>{
//   await AppDataSource.synchronize(true);
//   await runSeeder(AppDataSource,MainSeeder)
//   process.exit(0)
// })
