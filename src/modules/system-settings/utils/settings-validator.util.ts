import { BadRequestException } from '@nestjs/common';
import { SettingDataType } from '@/modules/system-settings/enums/system-settings.enum';

export function validateSettingsValue(
  value: string,
  dataType: SettingDataType,
): void {
    
  if (value === null || value === undefined) {
    throw new BadRequestException(
      `Value cannot be null or undefined for type ${dataType}`,
    );
  }

  const trimmed = value.trim();

  switch (dataType) {
    case SettingDataType.BOOLEAN: {
      const lower = trimmed.toLowerCase();
      if (
        lower !== 'true' &&
        lower !== 'false' &&
        lower !== '1' &&
        lower !== '0'
      ) {
        throw new BadRequestException(
          `Invalid boolean value '${value}'. Expected 'true', 'false', '1', or '0'.`,
        );
      }
      break;
    }

    case SettingDataType.NUMBER: {
      if (trimmed === '' || isNaN(Number(trimmed))) {
        throw new BadRequestException(
          `Invalid numeric value '${value}'. Must be a valid number.`,
        );
      }
      break;
    }

    case SettingDataType.DATE: {
      const timestamp = Date.parse(trimmed);
      if (isNaN(timestamp)) {
        throw new BadRequestException(
          `Invalid ISO date string '${value}'. Expected valid date (e.g., '2026-09-28T00:00:00.000Z').`,
        );
      }
      break;
    }

    case SettingDataType.JSON: {
      try {
        JSON.parse(trimmed);
      } catch (error) {
        throw new BadRequestException(
          `Invalid JSON structure '${value}'. Value must be valid JSON.`,
        );
      }
      break;
    }

    case SettingDataType.STRING: {
      // Any string is valid
      break;
    }

    default: {
      throw new BadRequestException(`Unsupported data type: ${dataType}`);
    }
  }
}
