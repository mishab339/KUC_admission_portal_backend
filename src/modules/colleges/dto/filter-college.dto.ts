import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CollegeType } from '@/modules/colleges/enums/college-type.enum';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class FilterCollegeDto {
  @ApiPropertyOptional({ example: 'government' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: CollegeCategory })
  @IsOptional()
  @IsEnum(CollegeCategory)
  collegeCategory?: CollegeCategory;

  @ApiPropertyOptional({ enum: CollegeType })
  @IsOptional()
  @IsEnum(CollegeType)
  collegeType?: CollegeType;

  @ApiPropertyOptional({ example: 'kannur' })
  @IsOptional()
  @IsNumber()
  districtId?: number;

  @ApiPropertyOptional({ example: 'kerala' })
  @IsOptional()
  @IsNumber()
  stateId?: number;

  @ApiPropertyOptional({ example: 'Thalipparamb' })
  @IsOptional()
  @IsString()
  taluk?: string;

  @ApiPropertyOptional({ enum: CollegeCommunityCategory })
  @IsOptional()
  @IsEnum(CollegeCommunityCategory)
  communityCategory?: CollegeCommunityCategory;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  isInCap?: boolean;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  isActive?: boolean;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  isAdmissionOpen?: boolean;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseInt(value))
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => parseInt(value))
  limit?: number = 10;

  @ApiPropertyOptional({
    example: 'collegeName',
    default: 'createdAt',
    description: 'Field to sort by',
  })
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    example: 'ASC',
    default: 'DESC',
    enum: ['ASC', 'DESC'],
  })
  @IsOptional()
  @IsString()
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
