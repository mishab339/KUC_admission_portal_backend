import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { QuotaAllocationType } from '@/modules/seat-matrix/entities/seat-rule-template-a/seat-rule-quota.entity';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsNumber,
  IsArray,
  ValidateNested,
  IsBoolean,
} from 'class-validator';

export class CreateSeatRuleQuotaDto {
  @IsEnum(SeatQuotaCategory)
  @IsNotEmpty()
  quotaCategory!: SeatQuotaCategory;

  @IsEnum(QuotaAllocationType)
  allocationType!: QuotaAllocationType;

  @IsNumber()
  percentage!: number;

  @IsNumber()
  @IsOptional()
  fixedCount?: number;

  @IsBoolean()
  isSupernumerary!: boolean;

  @IsBoolean()
  isCapSeat!: boolean;

  @IsNumber()
  @IsOptional()
  displayOrder?: number;
}

export class CreateSeatRuleTemplateDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(CollegeCategory)
  collegeCategory!: CollegeCategory;

  @IsEnum(CollegeCommunityCategory)
  @IsOptional()
  communityCategory?: CollegeCommunityCategory;

  @IsEnum(CourseCategory)
  courseCategory!: CourseCategory;

  @IsNumber()
  @IsOptional()
  districtId?: number | null;

  @IsString()
  academicYear!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSeatRuleQuotaDto)
  quotas!: CreateSeatRuleQuotaDto[];
}

export class UpdateSeatRuleTemplateDto extends PartialType(
  CreateSeatRuleTemplateDto,
) {}
