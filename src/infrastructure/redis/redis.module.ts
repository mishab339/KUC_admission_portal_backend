import {RedisShutdownService} from './redis-shutdown.service';
import { REDIS_CLIENT } from '@/infrastructure/redis/redis.constants';
import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const logger = new Logger('RedisModule');

        const client = new Redis({
          host: config.get<string>('redis.host'),
          port: config.get<number>('redis.port'),
          username: config.get<string>('redis.username'),
          password: config.get<string>('redis.password'),
          db: config.get<number>('redis.db'),
          retryStrategy(times) {
            const delay = Math.min(times * 1000, 2000);
            logger.warn(
              `Redis connection retrying in ${delay}ms... (Attempt ${times})`,
            );
            return delay;
          },
          maxRetriesPerRequest: 3,
          tls: config.get('redis.tls'),
          enableOfflineQueue: false,
          connectTimeout: 5000,
          commandTimeout: 3000,
        });

        client.on('connect', () => {
          logger.log(' Successfully connected to Redis.');
        });
        client.on('error', (err) => {
          logger.error(`Redis Error: ${err.message}`);
        });

        return client;
      },
    },
    RedisShutdownService,
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
