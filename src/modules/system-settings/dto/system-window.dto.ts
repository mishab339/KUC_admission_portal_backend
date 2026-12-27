import { IsAfterStartsAtConstraint } from '@/common/validators/is-after-starts-at.validator';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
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
  @ApiProperty({ enum: WindowType, example: WindowType.OPTION_EDIT })
  @IsEnum(WindowType)
  key!: WindowType;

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

export class ToggleWindowDto {
  @IsBoolean()
  isActive!: boolean; 

  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}
