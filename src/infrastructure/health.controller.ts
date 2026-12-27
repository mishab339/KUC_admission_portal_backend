import { Controller, Get, Header, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { getQueueToken } from '@nestjs/bullmq';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { INDEX_COMPUTATION_QUEUE } from '@/modules/indexMarks/constants/index-mark.constant';
import { QUEUE_NAMES } from './queue/queue.constants';
import { REDIS_CLIENT } from './redis/redis.constants';

@Public()
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly database: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly modules: ModuleRef,
    private readonly config: ConfigService,
  ) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Check whether the API process responds' })
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Check MySQL and Redis availability' })
  @ApiResponse({ status: 503, description: 'A required dependency is unavailable' })
  ready() {
    return this.check(async () => {
      const [, pong] = await Promise.all([this.database.query('SELECT 1'), this.redis.ping()]);
      return pong === 'PONG';
    });
  }

  @Get('workers')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Check for workers on required, unpaused job queues' })
  @ApiResponse({ status: 503, description: 'Queue paused, offline or without a worker' })
  workers() {
    return this.check(async () => {
      const queues: string[] = [QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE, QUEUE_NAMES.ALLOTMENT_QUEUE];
      if (this.config.get('INDEX_COMPUTATION_MODE') === 'queued') queues.push(INDEX_COMPUTATION_QUEUE);
      const available = await Promise.all(queues.map(async name => {
        const queue = this.modules.get<Queue>(getQueueToken(name), { strict: false });
        const [count, paused] = await Promise.all([queue.getWorkersCount(), queue.isPaused()]);
        return count > 0 && !paused;
      }));
      return available.every(Boolean);
    });
  }

  private async check(probe: () => Promise<boolean>) {
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeout = new Promise<boolean>(resolve => {
        timer = setTimeout(() => resolve(false), 3000);
      });
      if (await Promise.race([probe(), timeout])) return { status: 'ok' };
    } catch {
      // Public probes must not expose database or queue errors.
    } finally {
      clearTimeout(timer);
    }
    throw new ServiceUnavailableException('Unavailable');
  }
}
