// src/modules/applications/dtos/submit-misc-and-weightage.dto.ts
import {
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsString,
  IsInt,
  IsBoolean,
  Min,
  Max,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { WeightageType } from '../entities/applicant-weightate.entity';
import { Type } from 'class-transformer';

export class WeightageItemDto {
  @IsNotEmpty()
  @IsEnum(WeightageType)
  weightageType!: WeightageType;

  @IsOptional()
  @IsString()
  certificateNo?: string;
}

export class SubmitMiscAndWeightageDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeightageItemDto)
  weightages!: WeightageItemDto[];

  // Miscellaneous Fields
  @IsOptional()
  @IsInt()
  nomineeTypeId?: number;

  @IsOptional()
  @IsBoolean()
  prefPrivate?: boolean = false;

  @IsOptional()
  @IsBoolean()
  regularDegreeCompleted?: boolean = false;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(100)
  age?: number;

  @IsOptional()
  @IsBoolean()
  isSportsQuota?: boolean = false;

  @IsOptional()
  @IsString()
  sportsLevel?: string;

  @IsOptional()
  @IsString()
  sportsItem?: string;
}
