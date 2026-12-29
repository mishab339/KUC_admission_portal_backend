import { REDIS_CLIENT } from '@/infrastructure/redis/redis.constants';
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
} from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisShutdownService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisShutdownService.name);
  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redisClient: Redis,
  ) {}

  async onApplicationShutdown(shutdownSignal?: string): Promise<void> {
    this.logger.log(`Closing Redis connection. Signal: ${shutdownSignal}`);

    try {
      if (this.redisClient.status === 'ready') {
        await this.redisClient.quit();
      } else {
        this.redisClient.disconnect();
      }
      this.logger.log('Redis connection closed successfully');
    } catch (error) {
      this.logger.error('Failed to close Redis connection gracefully', error);

      this.redisClient.disconnect();
    }
  }
}
