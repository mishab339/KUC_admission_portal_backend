import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
  Matches,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { PartialType } from '@nestjs/swagger';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';

export class CreateCollegeCategorySeatDistributionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsEnum(CollegeCategory)
  @IsNotEmpty()
  collegeCategory!: CollegeCategory;

  @IsOptional()
  @IsEnum(CollegeCommunityCategory)
  communityCategory?: CollegeCommunityCategory;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  generalQuotaPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  scPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  stPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  communityQuotaPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  managementQuotaPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  muPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  etbPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  obhPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  lcPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  obxPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  ewsPercent?: number;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'academicYear must follow format YYYY-YYYY (e.g. 2025-2026)',
  })
  academicYear?: string;
}

export class UpdateCollegeCategorySeatDistributionDto extends PartialType(
  CreateCollegeCategorySeatDistributionDto,
) {}


export class FilterCollegeCategorySeatDistributionDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(CollegeCategory)
  collegeCategory?: CollegeCategory;

  @IsOptional()
  @IsEnum(CollegeCommunityCategory)
  communityCategory?: CollegeCommunityCategory;

  @IsOptional()
  @IsString()
  academicYear?: string;
}