import { IsAfterStartsAtConstraint } from '@/common/validators/is-after-starts-at.validator';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Validate,
} from 'class-validator';
import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

export class CreateSystemWindowDto {
  // @ApiProperty({ enum: WindowType, example: WindowType.OPTION_EDIT })
  // @IsEnum(WindowType)
  // type!: WindowType;
  @ApiProperty({ name: 'key', example: 'OPTION_EDIT' })
  @IsString()
  key!: string;

  @ApiProperty({
    example: 'Trial Allotment Option Edit Window',
    minLength: 5,
    maxLength: 255,
  })
  @IsString()
  @Length(5, 255)
  label!: string;

  @ApiProperty({ example: '2026-06-05T10:00:00.000Z' })
  @IsDateString()
  startsAt!: string;

  @ApiProperty({ example: '2026-06-06T18:00:00.000Z' })
  @IsDateString()
  @Validate(IsAfterStartsAtConstraint)
  endsAt!: string;
}

// export class CancelSystemWindowDto {
//   @ApiPropertyOptional({
//     example: 'Wrong end time — replaced by a corrected window',
//   })
//   @IsOptional()
//   @IsString()
//   @MaxLength(500)
//   reason?: string;
// }

// src/modules/system-windows/dto/toggle-window-status.dto.ts

export class ToggleWindowDto {
  @IsBoolean()
  @IsOptional()
  isActive?: boolean; // Optional: Explicit true/false, or omit to auto-flip

  @IsString()
  @IsOptional()
  reason?: string;
}