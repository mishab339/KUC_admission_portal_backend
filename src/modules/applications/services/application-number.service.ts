import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { InjectRepository } from '@nestjs/typeorm';
import { ApplicationSequence } from '../entities/application-sequence.entity';
import { EntityManager, Repository } from 'typeorm';

@Injectable()
export class ApplicationNumberService {
  private readonly logger = new Logger(ApplicationNumberService.name);
  // constructor(@InjectRedis() private readonly redis: Redis) {}
  // async generate(): Promise<string> {
  //   const year = new Date().getFullYear();
  //   const redisKey = `app_seq:${year}`;
  //   // INCR is atomic — no race conditions under concurrent requests
  //   const seq = await this.redis.incr(redisKey);
  //   // Set TTL on first creation: expire 90 days after year end
  //   if (seq === 1) {
  //     const nextYearStart = new Date(year + 1, 0, 1).getTime();
  //     const ttlSeconds =
  //       Math.ceil((nextYearStart - Date.now()) / 1000) + 90 * 86400;
  //     await this.redis.expire(redisKey, ttlSeconds);
  //   }

  //   const sequence = seq.toString().padStart(6, '0');
  //   const appNumber = `APP${year}${sequence}`;
  //   this.logger.debug(`Generated application number: ${appNumber}`);
  //   return appNumber;
  // }
  constructor(
    @InjectRepository(ApplicationSequence)
    private readonly sequenceRepo: Repository<ApplicationSequence>,
  ) {}
  async generate(manager: EntityManager): Promise<string> {
    const year = new Date().getFullYear();

    let sequence = await manager.findOne(ApplicationSequence, {
      where: { year },
      lock: {
        mode: 'pessimistic_write',
      },
    });
    if (!sequence) {
      sequence = manager.create(ApplicationSequence, {
        year,
        currentValue: 0,
      });
      await manager.save(sequence);
    }
    console.log(sequence);
    console.log('Before:', sequence.currentValue);
    sequence.currentValue = Number(sequence.currentValue) + 1;

    console.log('After:', sequence.currentValue);

    await manager.save(sequence);
    const saved = await manager.findOne(ApplicationSequence, {
      where: { year },
    });

    console.log(saved);
    const applicationNumber = `APP${year}${sequence.currentValue.toString().padStart(6, '0')}`;
    return applicationNumber;
  }
}
