import { CreateSystemWindowDto } from '@/modules/system-settings/dto/system-window.dto';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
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

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

const CACHE_TTL_SECONDS = 30; // safety-net fallback only — real invalidation is explicit on every write

export interface CachedWindow {
  key: string;
  startsAt: string;
  endsAt: string;
}

function cacheKey(key: string): string {
  return `system-windows:${key}`;
}

/**
 * Window types where only ONE non-cancelled, not-yet-ended window may
 * exist at a time — a new one can't be scheduled until the existing one
 * is cancelled or has already passed. OPTION_EDIT is singleton by
 * default (there's normally exactly one correction window per cycle,
 * not several running or queued up). Other types default to allowing
 * multiple scheduled windows (e.g. several admission rounds) unless
 * added here.
 */

const SINGLETON_WINDOW_TYPES: ReadonlySet<string> = new Set([
  WindowType.OPTION_EDIT,
]);

/**
 * Generic across every WindowType — application registration, admission,
 * option-edit, and anything added later. One service, one cache strategy,
 * one overlap rule (scoped per type — windows of DIFFERENT types are
 * allowed to overlap; windows of the SAME type are not).
 */

@Injectable()
export class SystemWindowService {
  private readonly logger = new Logger(SystemWindowService.name);

  constructor(
    @InjectRepository(SystemWindow)
    private readonly windowRepo: Repository<SystemWindow>,
    @Inject(REDIS_CLIENT) private readonly redis: RedisLike,
  ) {}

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
    // window.isCancelled = dto.isCancelled ?? false;
    // window.cancellationReason = dto.isCancelled ? (dto.cancellationReason ?? null) : null;

    if (adminId) {
      window.createdBy = adminId;
    }

    const saved = await this.windowRepo.save(window);

    // Update RAM Cache immediately for zero-downtime application
    this.redis.set(dto.key, saved);
    return saved;
  }

  // -----------------------------------------------------------------------
  // Admin-facing CRUD
  // ----------------------------------------------------------------------
  async create(
    dto: CreateSystemWindowDto,
    adminUserId: string,
  ): Promise<SystemWindow> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    const window = await this.windowRepo.save(
      this.windowRepo.create({
        key: dto.key,
        label: dto.label,
        startsAt,
        endsAt,
        createdBy: adminUserId,
      }),
    );

    await this.invalidateCache(window.key);
    return window;
  }

  /**
   * Fetch window state from RAM cache
   */
  async getWindow(key: string): Promise<CachedWindow | null> {
    const redisKey = cacheKey(key);
    const cached = await this.redis.get(redisKey);
    if (!cached) {
      return null;
    }
    return JSON.parse(cached) as CachedWindow;
  }

  /** Get all windows for Admin UI dashboard */
  async getAllWindows(): Promise<SystemWindow[]> {
    return await this.windowRepo.find();
  }

  async cancel(
    key: string,
    adminUserId: string,
    reason?: string,
  ): Promise<SystemWindow> {
    const window = await this.windowRepo.findOneByOrFail({ key });

    await this.windowRepo.update(
      { key },
      {
        isCancelled: true,
        cancelledBy: adminUserId,
        cancelledAt: new Date(),
        cancellationReason: reason ?? null,
      },
    );
    await this.invalidateCache(key);
    return this.windowRepo.findOneByOrFail({ key });
  }

  async list(key?: string): Promise<SystemWindow[]> {
    return this.windowRepo.find({
      where: key ? { key } : {},
      order: { startsAt: 'DESC' },
    });
  }

  // -----------------------------------------------------------------------
  // Hot path — cached per type, never hits MySQL under load
  // -----------------------------------------------------------------------

  async isOpen(type: WindowType): Promise<boolean> {
    const windows = await this.getCachedWindows(type);
    const now = Date.now();
    return windows.some(
      (w) =>
        new Date(w.startsAt).getTime() <= now &&
        new Date(w.endsAt).getTime() >= now,
    );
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

  private async getCachedWindows(type: WindowType): Promise<CachedWindow[]> {
    const key = cacheKey(type);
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

    return this.refreshCacheFromDb(type);
  }

  private async refreshCacheFromDb(key: string): Promise<CachedWindow[]> {
    const rows = await this.windowRepo.find({
      where: { key, isCancelled: false },
    });
    const payload: CachedWindow[] = rows.map((w) => ({
      key,
      startsAt: w.startsAt.toISOString(),
      endsAt: w.endsAt.toISOString(),
    }));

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
