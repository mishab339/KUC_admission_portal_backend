import { RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { PartialType } from '@nestjs/mapped-types';
import {
  IsEnum,
  IsBoolean,
  ValidateIf,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsDateString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAllotmentRoundDto {
  @IsInt()
  @Min(1)
  @IsNotEmpty()
  roundNumber!: number;

  @IsEnum(RoundType)
  @IsNotEmpty()
  roundType!: RoundType;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  enableScStInterchange?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  enableSebcRedistribution?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  enableReservationConversion?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  notificationReference?: string;

  @IsString()
  @IsOptional()
  academicYear?: string;

  @IsDateString()
  @IsOptional()
  reportingStartDate?: string;

  @IsDateString()
  @IsOptional()
  reportingEndDate?: string;
}

export class UpdateAllotmentRoundDto extends PartialType(
  CreateAllotmentRoundDto,
) {}
