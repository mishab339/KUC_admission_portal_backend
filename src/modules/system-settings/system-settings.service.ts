import { Injectable, OnModuleInit } from '@nestjs/common';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SettingDataType, SettingKey } from '@/modules/system-settings/enums/setting.enum';
import { validateSettingsValue } from '@/modules/system-settings/utils/settings-validator.util';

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

  /**
   * Get a boolean setting instantly from memory (e.g., IS_CORRECTION_WINDOW_ACTIVE)
   */
  getBoolean(key: string, defaultValue = false): boolean {
    const item = this.cache.get(key);
    if (!item) return defaultValue;
    return item.value === 'true' || item.value === '1';
  }

  /**
   * Get a date setting (e.g., CORRECTION_WINDOW_END_DATE)
   */
  getDate(key: string): Date | null {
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

    // 2. Parse string to number
    const parsedNumber = Number(item.value);

    // 3. Return fallback if result is NaN (Not a Number), otherwise return parsed value
    return Number.isNaN(parsedNumber) ? defaultValue : parsedNumber;
  }

  /** Read String Setting */
  getString(key: SettingKey | string, defaultValue = ''): string {
    const item = this.cache.get(key);
    return item ? item.value : defaultValue;
  }

  isOptionCorrectionWindowActive(): boolean {
    const isMasterToggleOn = this.getBoolean(
      SettingKey.OPTION_CORRECTION_WINDOW_ACTIVE,
      false,
    );
    if (!isMasterToggleOn) return false;
    const now = new Date();
    const startDate = this.getDate(SettingKey.OPTION_CORRECTION_START_DATE);
    const endDate = this.getDate(SettingKey.OPTION_CORRECTION_END_DATE);

    if (startDate && now < startDate) return false;
    if (endDate && now > endDate) return false;

    return true;
  }

  /** Get Correction Fee Amount */
  getCorrectionFeeAmount(): number | null {
    return this.getNumber(SettingKey.OPTION_CORRECTION_FEE_AMOUNT, 500); // Default 500
  }

  /**
   * Update or create a system setting (Admin operation)
   */
  async setSetting(
    key: string,
    value: string,
    dataType: SettingDataType,
    adminId: string,
    description?: string,
  ): Promise<void> {
    // validateSettingsValue(value, dataType);
    
    let setting = await this.settingRepo.findOneBy({ key });

    if (!setting) {
      setting = this.settingRepo.create({ key, value, dataType, description });
    } else {
      setting.value = value;
      setting.dataType = dataType;
    }

    setting.updatedByAdminId = adminId;
    await this.settingRepo.save(setting);

    // Update in-memory cache immediately
    this.cache.set(key, { value, dataType });
  }

  /** Get all raw settings for the Admin UI */
  async getAllSettings(): Promise<SystemSetting[]> {
    return await this.settingRepo.find();
  }
}
