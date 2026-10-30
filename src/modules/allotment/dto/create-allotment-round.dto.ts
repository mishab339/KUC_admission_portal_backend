import { RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { PartialType } from '@nestjs/mapped-types';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsDateString,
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
