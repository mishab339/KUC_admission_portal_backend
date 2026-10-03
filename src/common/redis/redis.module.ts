import { REDIS_CLIENT } from '@/common/redis/constants/redis.constants';
import { Global, Logger, Module, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const redisProvider: Provider = {
  provide: REDIS_CLIENT,
  useFactory: (configService: ConfigService) => {
    const logger = new Logger('RedisModule');
    const client = new Redis({
      host: configService.get<string>('REDIS_HOST', 'localhost'),
      port: configService.get<number>('REDIS_PORT', 6379),
      password: configService.get<string>('REDIS_PASSWORD') || undefined,
      db: configService.get<number>('REDIS_DB', 0),
      retryStrategy(times) {
        const delay = Math.min(times * 1000, 2000);
        logger.warn(
          `Redis connection retrying in ${delay}ms... (Attempt ${times})`,
        );
        return delay;
      },
      maxRetriesPerRequest: 3,
    });

    client.on('connect', () => {
      logger.log(' Successfully connected to Redis.');
    });

    client.on('error', (err) => {
      logger.error(`Redis Error: ${err.message}`);
    });

    return client;
  },
  inject: [ConfigService],
};

@Global()
@Module({
  providers: [redisProvider],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
