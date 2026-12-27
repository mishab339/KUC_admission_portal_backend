import { admissionsAreClosed, requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { windowOpen } from '@/modules/applications/services/application-state';
import { CreateSystemWindowDto } from '@/modules/system-settings/dto/system-window.dto';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class SystemWindowService {
  constructor(
    @InjectRepository(SystemWindow)
    private readonly windowRepo: Repository<SystemWindow>,
  ) {}

  async setWindow(
    dto: CreateSystemWindowDto,
    adminId: string,
  ): Promise<SystemWindow> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (startsAt >= endsAt) {
      throw new BadRequestException(
        'startsAt timestamp must be strictly before endsAt timestamp.',
      );
    }

    this.requireFutureEnd(endsAt);
    return this.windowRepo.manager.transaction(async manager => {
      await requireOpenAdmissions(manager);
      const existing = await manager.findOne(SystemWindow, {
        where: { key: dto.key },
        lock: { mode: 'pessimistic_write' },
      });
      const window = existing ?? manager.create(SystemWindow, { key: dto.key, createdBy: adminId });
      window.label = dto.label;
      window.startsAt = startsAt;
      window.endsAt = endsAt;
      window.isActive = true;
      window.statusReason = null;
      window.updatedBy = adminId;
      return manager.save(window);
    });
  }

  private requireFutureEnd(endsAt: Date) {
    if (endsAt.getTime() <= Date.now())
      throw new BadRequestException('Choose a future end time before enabling this schedule');
  }

  async getWindow(key: WindowType) {
    return this.windowRepo.findOneBy({ key });
  }

  async isWindowActive(key: WindowType): Promise<boolean> {
    return this.windowRepo.manager.transaction(async manager => {
      if (await admissionsAreClosed(manager)) return false;
      return windowOpen(await manager.findOneBy(SystemWindow, { key }));
    });
  }

  async toggleWindowStatus(key: WindowType, adminId: string, isActive: boolean, reason?: string) {
    return this.windowRepo.manager.transaction(async manager => {
      if (isActive) await requireOpenAdmissions(manager);
      const window = await manager.findOne(SystemWindow, {
        where: { key },
        lock: { mode: 'pessimistic_write' },
      });
      if (!window) throw new NotFoundException('System window not found');
      if (isActive) this.requireFutureEnd(window.endsAt);
      window.isActive = isActive;
      window.statusReason = reason ?? (isActive ? 'Activated by admin' : 'Deactivated by admin');
      window.updatedBy = adminId;
      return manager.save(window);
    });
  }

  async getAllWindows(key?: string): Promise<SystemWindow[]> {
    return this.windowRepo.find({
      where: key ? { key } : {},
      order: { startsAt: 'DESC' },
    });
  }
}
