// src/modules/system-settings/dto/update-correction-settings.dto.ts

import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { SettingDataType } from '../enums/setting.enum';

export class UpdateCorrectionSettingsDto {
  @IsBoolean()
  isActive!: boolean;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  feeAmount?: number;
}

// src/modules/system-settings/dto/update-setting.dto.ts

export class UpdateSettingDto {
  @IsString()
  @IsNotEmpty()
  key!: string;

  @IsString()
  @IsNotEmpty()
  value!: string;

  @IsEnum(SettingDataType)
  dataType!: SettingDataType;

  @IsString()
  @IsOptional()
  description?: string;
}