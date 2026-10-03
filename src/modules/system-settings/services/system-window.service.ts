import { REDIS_CLIENT } from '@/common/redis/constants/redis.contants';
import { CreateSystemWindowDto } from '@/modules/system-settings/dto/system-window.dto';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { LessThanOrEqual, MinKey, MoreThanOrEqual, Repository } from 'typeorm';

export interface CachedWindow {
  key: string;
  startsAt: number;
  endsAt: number;
  isActive: boolean;
}

function cacheKey(key: string): string {
  return `system-windows:${key}`;
}

@Injectable()
export class SystemWindowService implements OnModuleInit {
  private readonly logger = new Logger(SystemWindowService.name);
  private windowCache = new Map<string, CachedWindow>();

  constructor(
    @InjectRepository(SystemWindow)
    private readonly windowRepo: Repository<SystemWindow>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.refreshCache();
  }

  async refreshCache(): Promise<void> {
    const windows = await this.windowRepo.find();
    this.windowCache.clear();
    for (const window of windows) {
      const key = cacheKey(window.key);
      const payload: CachedWindow = {
        key: key,
        startsAt: window.startsAt.getTime(),
        endsAt: window.endsAt.getTime(),
        isActive: window.isActive,
      };
      this.redis.hset(key, payload);
    }
  }

  async setWindow(
    dto: CreateSystemWindowDto,
    adminId?: string,
  ): Promise<SystemWindow> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (startsAt >= endsAt) {
      throw new BadRequestException(
        'startsAt timestamp must be strictly before endsAt timestamp.',
      );
    }

    let window = await this.windowRepo.findOneBy({ key: dto.key });

    if (!window) {
      window = this.windowRepo.create({ key: dto.key });
    }

    window.label = dto.label;
    window.startsAt = startsAt;
    window.endsAt = endsAt;
    window.isActive = true;

    if (adminId) {
      window.createdBy = adminId;
    }

    const saved = await this.windowRepo.save(window);

    const payload: CachedWindow = {
      key: saved.key,
      startsAt: saved.startsAt.getTime(),
      endsAt: saved.endsAt.getTime(),
      isActive: saved.isActive,
    };

    this.redis.hset(cacheKey(saved.key), payload);
    return saved;
  }

  async isWindowActive(key: WindowType): Promise<boolean> {
    const window = await this.getWindow(key);
    if (!window || !window.isActive) return false;
    const now = Date.now();
    return window.startsAt <= now && now <= window.endsAt;
  }

  async toggleWindowStatus(
    key: WindowType,
    adminId: string,
    targetState?: boolean,
    reason?: string,
  ): Promise<SystemWindow> {
    const generatedKey = cacheKey(key);
    const window = await this.windowRepo.findOneBy({ key });
    if (!window) {
      throw new NotFoundException(`System window with key '${key}' not found.`);
    }

    // If targetState is passed, use it; otherwise, flip current state
    const newState = targetState !== undefined ? targetState : !window.isActive;

    window.isActive = newState;
    window.statusReason =
      reason ?? (newState ? 'Activated by admin' : 'Deactivated by admin');
    window.updatedBy = adminId;

    const saved = await this.windowRepo.save(window);

    const payload: CachedWindow = {
      key: key,
      startsAt: window.startsAt.getTime(),
      endsAt: window.endsAt.getTime(),
      isActive: window.isActive,
    };

    this.redis.hset(generatedKey, payload);
    this.logger.log(
      `Window '${key}' status toggled to ${newState} by admin '${adminId}'.`,
    );

    return saved;
  }

  /**
   * Fetch window state from RAM cache
   */
  async getWindow(key: string): Promise<CachedWindow | null> {
    const redisKey = cacheKey(key);
    try {
      const hash = await this.redis.hgetall(redisKey);
      if (hash && hash.startsAtMs) {
        return {
          key,
          startsAt: Number(hash.startsAt),
          endsAt: Number(hash.endsAt),
          isActive: hash.isActive === '1' || hash.isActive === 'true',
        };
      }
    } catch (error: any) {
      this.logger.warn(`Redis fetch failed for ${redisKey}: ${error.message}`);
    }

    return this.refreshCacheFromDb(key);
  }

  /** Get all windows for Admin UI dashboard */
  async getAllWindows(key?: string): Promise<SystemWindow[]> {
    return await this.windowRepo.find({
      where: key ? { key } : {},
      order: { startsAt: 'DESC' },
    });
  }

  private async refreshCacheFromDb(key: string): Promise<CachedWindow | null> {
    const dbWindow = await this.windowRepo.findOne({
      where: { key, isActive: true },
    });

    if (!dbWindow) {
      return null;
    }

    const window = {
      key,
      startsAt: dbWindow.startsAt.getTime(),
      endsAt: dbWindow.endsAt.getTime(),
      isActive: dbWindow.isActive,
    };

    try {
      await this.redis.hset(cacheKey(key), window);
    } catch (err: any) {
      this.logger.error(
        `Failed to update Redis cache for ${key}: ${err.message}`,
      );
    }

    return {
      key: window.key,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      isActive: dbWindow.isActive,
    };
  }

  async invalidateCache(key: string): Promise<void> {
    await this.redis.del(cacheKey(key)).catch((err) => {
      this.logger.warn(
        `Redis cache invalidation failed for ${cacheKey(key)} ${err?.message}`,
      );
    });
  }
}
