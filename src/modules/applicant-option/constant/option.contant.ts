import { BadRequestException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import {
  SettingDataType,
  SettingKey,
} from '@/modules/system-settings/enums/system-settings.enum';

export const MAX_OPTIONS_PER_APPLICATION = 20;
// Reserve 1000 priority values for temporary reordering inside the save transaction.
export function parseMaximumOptionsPerApplication(
  value: string,
  type: SettingDataType,
) {
  if (
    typeof value !== 'string' ||
    type !== SettingDataType.NUMBER ||
    !/^[1-9][0-9]*$/.test(value) ||
    Number(value) > 2147482647
  )
    throw new BadRequestException(
      'Option limit must be a positive whole number within the priority range',
    );
  return Number(value);
}
export async function getMaximumOptionsPerApplication(manager: EntityManager) {
  const optionLimitSetting = await manager.findOneBy(SystemSetting, {
    key: SettingKey.MAX_OPTIONS_PER_APPLICATION,
  });
  return optionLimitSetting
    ? parseMaximumOptionsPerApplication(
        optionLimitSetting.value,
        optionLimitSetting.dataType,
      )
    : MAX_OPTIONS_PER_APPLICATION;
}
