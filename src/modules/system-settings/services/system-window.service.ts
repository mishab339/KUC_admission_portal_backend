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
import { LessThanOrEqual, MinKey, MoreThanOrEqual, Repository } from 'typeorm';

export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode: 'EX',
    ttlSeconds: number,
  ): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

export interface CachedWindow {
  key: string;
  startsAt: Date;
  endsAt: Date;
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
    // @Inject(REDIS_CLIENT) private readonly redis: RedisLike,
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
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        isActive: window.isActive,
      };
      this.windowCache.set(key, payload);
    }
  }

  /**
   * Upsert (Create or Update) Window Configuration
   */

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
      startsAt: saved.startsAt,
      endsAt: saved.endsAt,
      isActive: saved.isActive,
    };

    const key = cacheKey(saved.key);
    this.windowCache.set(key, payload);
    // Update RAM Cache immediately for zero-downtime application
    // this.redis.set(key, JSON.stringify(payload), 'EX', 200);
    return saved;
  }

  async isWindowActive(key: WindowType): Promise<boolean> {
    const generatedKey = cacheKey(key);
    let window = this.windowCache.get(generatedKey);

    if (!window) {
      const dbWindow = await this.windowRepo.findOne({ where: { key } });

      if (!dbWindow) {
        return false;
      }

      window = {
        key: dbWindow.key,
        startsAt: new Date(dbWindow.startsAt),
        endsAt: new Date(dbWindow.endsAt),
        isActive: dbWindow.isActive,
      };

      this.windowCache.set(generatedKey, window);
    }

    // 1. Must exist and have master toggle set to true
    if (!window.isActive) {
      return false;
    }

    // 2. Current time must be within boundaries
    const now = Date.now();
    return window.startsAt.getTime() <= now && now <= window.endsAt.getTime();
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
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      isActive: window.isActive,
    };

    // Sync RAM cache immediately
    this.windowCache.set(generatedKey, payload);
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
    // const cached = await this.redis.get(redisKey);

    // const cached = await this.redis.get(key).catch((err) => {
    //   this.logger.warn(
    //     `Redis read failed for ${key}, falling back to DB: ${err?.message}`,
    //   );
    //   return null;
    // });

    // if (cached !== null) {
    //   try {
    //     return JSON.parse(cached) as CachedWindow[];
    //   } catch {
    //     this.logger.warn(
    //       `Failed to parse cached payload for ${key}, refreshing from DB`,
    //     );
    //   }
    // }
    try {
      const cached = this.windowCache.get(redisKey);

      if (cached) {
        return JSON.parse(cached) as CachedWindow;
      }
    } catch (error: any) {
      this.logger.warn(
        `Redis read/parse failed for key '${redisKey}', falling back to DB: ${error?.message}`,
      );
    }
    // if (cached !== null) {
    //   try {
    //     return cached;
    //   } catch (error) {
    //     this.logger.warn(
    //       `Failed to parse cached payload for ${key}, refreshing from DB`,
    //     );
    //   }
    // }

    return this.refreshCacheFromDb(key);
  }

  /** Get all windows for Admin UI dashboard */
  async getAllWindows(key?: string): Promise<SystemWindow[]> {
    return await this.windowRepo.find({
      where: key ? { key } : {},
      order: { startsAt: 'DESC' },
    });
  }

  /**
   * Returns the currently-open window (id + range) from the same cached
   * list as isOpen() — the guard only needs the id to check request
   * scoping, so there's no reason to hit MySQL for this on every request.
   */
  async getActiveWindow(type: WindowType): Promise<CachedWindow | null> {
    const windows = await this.getCachedWindows(type);
    const now = Date.now();
    return (
      windows.find(
        (w) =>
          new Date(w.startsAt).getTime() <= now &&
          new Date(w.endsAt).getTime() >= now,
      ) ?? null
    );
  }

  private async getCachedWindows(key: WindowType): Promise<CachedWindow[]> {
    const generatedKey = cacheKey(key);
    const cached = await this.redis.get(key).catch((err) => {
      this.logger.warn(
        `Redis read failed for ${key}, falling back to DB: ${err?.message}`,
      );
      return null;
    });

    if (cached !== null) {
      try {
        return JSON.parse(cached) as CachedWindow[];
      } catch {
        this.logger.warn(
          `Failed to parse cached payload for ${key}, refreshing from DB`,
        );
      }
    }

    return this.refreshCacheFromDb(key);
  }

  private async refreshCacheFromDb(key: string): Promise<CachedWindow | null> {
    const window = await this.windowRepo.findOne({
      where: { key, isActive: true },
    });

    if (!window) {
      return null;
    }

    const payload: CachedWindow = {
      key,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      isActive: window.isActive,
    };

    await this.redis
      .set(cacheKey(key), JSON.stringify(payload), 'EX', CACHE_TTL_SECONDS)
      .catch((err) => {
        this.logger.warn(
          `Redis write failed for ${cacheKey(key)} (non-fatal): ${err?.message}`,
        );
      });

    return payload;
  }

  private async invalidateCache(key: string): Promise<void> {
    await this.redis.del(cacheKey(key)).catch((err) => {
      this.logger.warn(
        `Redis cache invalidation failed for ${cacheKey(key)} (will self-heal within ${CACHE_TTL_SECONDS}s): ${err?.message}`,
      );
    });
  }

  //   private async assertNoOverlap(
  //     key: string,
  //     startsAt: Date,
  //     endsAt: Date,
  //   ): Promise<void> {
  //     const overlapping = await this.windowRepo.findOne({
  //       where: {
  //         key,
  //         isCancelled: false,
  //         startsAt: LessThanOrEqual(endsAt),
  //         endsAt: MoreThanOrEqual(startsAt),
  //       },
  //     });
  //     if (overlapping) {
  //       throw new BadRequestException(
  //         `This ${key} window overlaps an existing one ("${overlapping.label}", ${overlapping.startsAt.toISOString()} – ${overlapping.endsAt.toISOString()}). Cancel it first or choose a non-overlapping range.`,
  //       );
  //     }
  //   }

  /**
   * For singleton types (OPTION_EDIT): reject creation if ANY non-cancelled
   * window of that type hasn't ended yet — not just one that overlaps the
   * new range. Blocks scheduling a second future window while one is
   * already active or pending, even if the two ranges don't literally
   * intersect (e.g. one in June, one in August).
   */

  //   private async assertSingletonIfApplicable(key: string): Promise<void> {
  //     if (!SINGLETON_WINDOW_TYPES.has(key)) return;
  //     const stillLive = await this.windowRepo.findOne({
  //       where: { key, isCancelled: false, endsAt: MoreThanOrEqual(new Date()) },
  //     });

  //     if (stillLive) {
  //       throw new BadRequestException(
  //         `A ${key} window already exists ("${stillLive.label}", ends ${stillLive.endsAt.toISOString()}) and only one is allowed at a time for this type. Cancel it first if you need to schedule a different one.`,
  //       );
  //     }
  //   }
}
