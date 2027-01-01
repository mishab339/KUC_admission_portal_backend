import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import { SettingDataType } from '@/modules/system-settings/enums/system-settings.enum';

export const admissionClosureKey = 'UG_ADMISSIONS_CLOSED';

export async function admissionsAreClosed(manager: EntityManager) {
  const setting = await manager.findOne(SystemSetting, {
    where: { key: admissionClosureKey },
    lock: { mode: 'pessimistic_read' },
  });
  return setting?.value === 'true';
}

export async function requireOpenAdmissions(manager: EntityManager) {
  if (await admissionsAreClosed(manager)) {
    throw new ConflictException('UG admissions are closed');
  }
}

export async function changeAdmissionClosure(
  manager: EntityManager,
  closed: boolean,
  adminId: string,
) {
  // Create the setting on the first close and serialize changes with admission writes.
  await manager
    .createQueryBuilder()
    .insert()
    .into(SystemSetting)
    .values({
      key: admissionClosureKey,
      value: 'false',
      dataType: SettingDataType.BOOLEAN,
      description: 'UG admissions closed by the university',
    })
    .orIgnore()
    .execute();
  const setting = await manager.findOneOrFail(SystemSetting, {
    where: { key: admissionClosureKey },
    lock: { mode: 'pessimistic_write' },
  });
  if (setting.value === String(closed))
    throw new ConflictException(
      closed ? 'Admissions already closed' : 'Admissions already open',
    );
  setting.value = String(closed);
  setting.updatedByAdminId = adminId;
  await manager.save(setting);
}
