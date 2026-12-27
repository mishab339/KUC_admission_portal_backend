import { registerAs } from '@nestjs/config';
import { redisOptions } from './redis.config';

export default registerAs('bullmq', () => ({
  connection: redisOptions(),
}));
