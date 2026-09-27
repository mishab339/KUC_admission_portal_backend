// modules/system-settings/system-settings.controller.ts

import { Controller, Get, Put, Body, UseGuards, Req } from '@nestjs/common';
import { SystemSettingsService } from './system-settings.service';

import { SettingDataType, SettingKey } from './enums/setting.enum';
import {
  UpdateCorrectionSettingsDto,
  UpdateSettingDto,
} from './dto/settings.dto';
import { CurrentUser } from '../auth/decorator/current-user.decorator';

@Controller('system/admin/settings')
// Add your AdminAuthGuard / RolesGuard here
export class SystemSettingsController {
  constructor(private readonly settingsService: SystemSettingsService) {}

  @Get()
  async getAll() {
    return await this.settingsService.getAllSettings();
  }

  @Put()
  async updateSetting(
    @Body() dto: UpdateSettingDto,
    @CurrentUser('id') adminId: string,
  ) {
    
    await this.settingsService.setSetting(
      dto.key,
      dto.value,
      dto.dataType,
      adminId,
      dto.description,
    );
    return { message: 'Setting updated successfully' };
  }

  // ==========================CORRECTION=======================

  /** Get current correction settings for Admin Dashboard */
  @Get('correction')
  async getCorrectionSettings() {
    return {
      isActive: this.settingsService.getBoolean(
        SettingKey.OPTION_CORRECTION_WINDOW_ACTIVE,
      ),
      startDate: this.settingsService.getDate(
        SettingKey.OPTION_CORRECTION_START_DATE,
      ),
      endDate: this.settingsService.getDate(
        SettingKey.OPTION_CORRECTION_END_DATE,
      ),
      feeAmount: this.settingsService.getCorrectionFeeAmount(),
    };
  }
  /** Update Correction Settings in one call */
  @Put('correction')
  async updateCorrectionSettings(
    @Body() dto: UpdateCorrectionSettingsDto,
    @Req() req: any,
  ) {
    const adminId = req.user.id;

    // 1. Save Active Toggle
    await this.settingsService.setSetting(
      SettingKey.OPTION_CORRECTION_WINDOW_ACTIVE,
      String(dto.isActive),
      SettingDataType.BOOLEAN,
      adminId,
      'Master toggle switch for option correction window',
    );

    // 2. Save Start Date
    if (dto.startDate) {
      await this.settingsService.setSetting(
        SettingKey.OPTION_CORRECTION_START_DATE,
        dto.startDate,
        SettingDataType.DATE,
        adminId,
        'Option correction window start timestamp',
      );
    }

    // 3. Save End Date
    if (dto.endDate) {
      await this.settingsService.setSetting(
        SettingKey.OPTION_CORRECTION_END_DATE,
        dto.endDate,
        SettingDataType.DATE,
        adminId,
        'Option correction window end timestamp',
      );
    }

    // 4. Save Fee Amount
    if (dto.feeAmount !== undefined) {
      await this.settingsService.setSetting(
        SettingKey.OPTION_CORRECTION_FEE_AMOUNT,
        String(dto.feeAmount),
        SettingDataType.NUMBER,
        adminId,
        'Fee required for processing option change requests',
      );
    }

    return { message: 'Correction window settings updated successfully.' };
  }
}

// INSERT INTO `system_settings` (`key`, `value`, `dataType`, `description`)
// VALUES
// ('OPTION_CORRECTION_WINDOW_ACTIVE', 'true', 'BOOLEAN', 'Master toggle for student option edits'),
// ('OPTION_CORRECTION_START_DATE', '2026-09-20T00:00:00.000Z', 'DATE', 'Correction window start time'),
// ('OPTION_CORRECTION_END_DATE', '2026-09-25T23:59:59.000Z', 'DATE', 'Correction window end time')
// ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);
