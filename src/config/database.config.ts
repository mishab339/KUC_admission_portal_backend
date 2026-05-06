import { registerAs } from '@nestjs/config';
import {SnakeNamingStrategy} from 'typeorm-naming-strategies'

export default registerAs('database', () => ({
  type: process.env.DB_TYPE || 'mysql',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT ?? '3306', 10),
  username: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD || '',
  name: process.env.DB_NAME || 'admission_portal',
  synchronize: process.env.DB_SYNC === 'true' ? true : false,
  autoLoadEntities: process.env.AUTO_LOAD_ENTITIES === 'true' ? true : false,
  namingStrategy: new SnakeNamingStrategy()
}));
