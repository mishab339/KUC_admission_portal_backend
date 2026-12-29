import { admissionClosureKey } from '@/modules/admission/services/admission-closure';
import { parseMaximumOptionsPerApplication } from '@/modules/applicant-option/constant/option.contant';
import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SettingDataType,
  SettingKey,
} from '@/modules/system-settings/enums/system-settings.enum';
import { validateSettingsValue } from '@/modules/system-settings/utils/settings-validator.util';
import { UpdateSettingDto } from '@/modules/system-settings/dto/system-settings.dto';

@Injectable()
export class SystemSettingsService implements OnModuleInit {
  // Fast in-memory cache to prevent DB reads on every request
  private cache = new Map<
    string,
    { value: string; dataType: SettingDataType }
  >();

  constructor(
    @InjectRepository(SystemSetting)
    private readonly settingRepo: Repository<SystemSetting>,
  ) {}

  async onModuleInit() {
    this.refreshCache();
  }

  async refreshCache(): Promise<void> {
    const settings = await this.settingRepo.find();
    this.cache.clear();
    for (const s of settings) {
      this.cache.set(s.key, { value: s.value, dataType: s.dataType });
    }
  }

  getBoolean(key: string, defaultValue = false): boolean {
    const item = this.cache.get(key);
    if (!item) return defaultValue;
    return item.value === 'true' || item.value === '1';
  }

  getDate(key: SettingKey): Date | null {
    const item = this.cache.get(key);
    if (!item || !item.value) return null;
    const date = new Date(item.value);
    return isNaN(date.getTime()) ? null : date;
  }

  getNumber(key: SettingKey | string, defaultValue = 0): number {
    const item = this.cache.get(key);
    if (
      !item ||
      !item.value === null ||
      item.value === undefined ||
      item.value.trim() === ''
    )
      return defaultValue;

    const parsedNumber = Number(item.value);

    return Number.isNaN(parsedNumber) ? defaultValue : parsedNumber;
  }

  getString(key: SettingKey | string, defaultValue = ''): string {
    const item = this.cache.get(key);
    return item ? item.value : defaultValue;
  }

  // isOptionCorrectionWindowActive(): boolean {
  //   const isMasterToggleOn = this.getBoolean(
  //     SettingKey.OPTION_CORRECTION_WINDOW_ACTIVE,
  //     false,
  //   );

  //   if (!isMasterToggleOn) return false;

  //   const now = new Date();
  //   const startDate = this.getDate(SettingKey.OPTION_CORRECTION_START_DATE);
  //   const endDate = this.getDate(SettingKey.OPTION_CORRECTION_END_DATE);

  //   if (startDate && now < startDate) return false;

  //   if (endDate && now > endDate) return false;

  //   return true;
  // }

  /** Get Correction Fee Amount */
  // getCorrectionFeeAmount(): number | null {
  //   return this.getNumber(SettingKey.OPTION_CORRECTION_FEE_AMOUNT, 500); // Default 500
  // }

  async setSetting(dto: UpdateSettingDto, adminId: string): Promise<void> {
    if (
      dto.key.trim().toUpperCase() === SettingKey.MAX_OPTIONS_PER_APPLICATION
    ) {
      dto.key = SettingKey.MAX_OPTIONS_PER_APPLICATION;
      parseMaximumOptionsPerApplication(dto.value, dto.dataType);
    }
    if (dto.key.trim().toUpperCase() === admissionClosureKey)
      throw new BadRequestException('Use the admission close or reopen endpoint');
    let setting = await this.settingRepo.findOneBy({ key: dto.key });
    if (setting?.key === admissionClosureKey)
      throw new BadRequestException('Use the admission close or reopen endpoint');

    if (!setting) {
      setting = this.settingRepo.create({
        key: dto.key,
        value: dto.value,
        dataType: dto.dataType,
        description: dto.description,
      });
    } else {
      setting.value = dto.value;
      setting.dataType = dto.dataType;
    }

    setting.updatedByAdminId = adminId;
    const savedSetting = await this.settingRepo.save(setting);

    this.cache.set(savedSetting.key, {
      value: savedSetting.value,
      dataType: savedSetting.dataType,
    });
  }

  async getAllSettings(): Promise<SystemSetting[]> {
    return await this.settingRepo.find();
  }
}
