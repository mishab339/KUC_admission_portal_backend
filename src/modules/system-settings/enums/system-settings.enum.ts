// src/modules/system-settings/enums/setting-keys.enum.ts

export enum SettingKey {
  // Option Correction Window Toggles
  OPTION_CORRECTION_WINDOW_ACTIVE = 'OPTION_CORRECTION_WINDOW_ACTIVE',
  OPTION_CORRECTION_START_DATE = 'OPTION_CORRECTION_START_DATE',
  OPTION_CORRECTION_END_DATE = 'OPTION_CORRECTION_END_DATE',

  // Fee Configurations
  OPTION_CORRECTION_FEE_AMOUNT = 'OPTION_CORRECTION_FEE_AMOUNT',
//   OPTION_CORRECTION_MAX_ALLOWED = 'OPTION_CORRECTION_MAX_ALLOWED', // e.g., Max 2 requests per student
}

export enum SettingDataType {
  BOOLEAN = 'BOOLEAN',
  NUMBER = 'NUMBER',
  STRING = 'STRING',
  DATE = 'DATE',
  JSON = 'JSON',
}