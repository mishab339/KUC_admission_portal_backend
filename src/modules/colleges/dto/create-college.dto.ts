import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import { CollegeCategory } from '../enums/college-category.enum';
import { CollegeCommunityCategory } from '../enums/college-community-category.enum';
import { CollegeType } from '../enums/college-type.enum';

export class CreateCollegeDto {
  @ApiProperty({
    example: 'CLG001',
    description: 'Unique college code',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  collegeCode!: string;

  @ApiProperty({
    example: 'Government Arts and Science College',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  collegeName!: string;

  @ApiProperty({
    example: '123, Main Road, Kozhikode',
  })
  @IsString()
  @IsNotEmpty()
  collegeAddress!: string;

  @ApiProperty({
    enum: CollegeCategory,
    example: CollegeCategory.GOVERNMENT,
  })
  @IsEnum(CollegeCategory)
  collegeCategory!: CollegeCategory;

  @ApiProperty({
    enum: CollegeType,
    isArray: true,
    example: [CollegeType.UG, CollegeType.PG],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(CollegeType, { each: true })
  collegeTypes!: CollegeType[];

  @ApiPropertyOptional({
    example: ['uuid-1', 'uuid-2'],
    description: 'List of course IDs offered by college',
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  courseIds?: string[];

  @ApiPropertyOptional({
    example: [{ id: 'uuid-1', category: 'Aided' }],
    description: 'List of course objects or IDs offered by college',
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  courses?: any[];

  @ApiPropertyOptional({
    description: 'Mapping of course ID to category (Aided/Non-Aided)',
  })
  @IsOptional()
  courseCategories?: Record<string, string>;

  @ApiPropertyOptional({ example: 'kannur', description: 'District name' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  district?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'State ID',
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  stateId?: number;

  @ApiPropertyOptional({
    example: 14,
    description: 'District ID',
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  districtId?: number;

  @ApiProperty({
    example: 'Kannur',
    description: 'Taluk name',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  taluk!: string;

  @ApiProperty({
    example: '670001',
  })
  @IsString()
  @Matches(/^[0-9]{6}$/, {
    message: 'Pincode must be exactly 6 digits.',
  })
  pincode!: string;

  @ApiProperty({
    example: false,
  })
  @IsBoolean()
  isInCap!: boolean;

  @ApiProperty({
    enum: CollegeCommunityCategory,
    example: CollegeCommunityCategory.BACKWARD_COMMUNITY,
  })
  @IsEnum(CollegeCommunityCategory)
  communityCategory!: CollegeCommunityCategory;

  @ApiProperty({
    example: '+91-495-2721234',
  })
  @IsString()
  @MaxLength(20)
  contactNumber!: string;

  @ApiProperty({
    example: 'info@college.edu',
  })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    example: 'https://www.college.edu',
  })
  @IsOptional()
  @IsUrl()
  websiteUrl?: string;

  @ApiPropertyOptional({
    example: 'Government Arts and Science College established in 1957.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/logo.png',
  })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/college.jpg',
  })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiProperty({
    example: true,
  })
  @IsBoolean()
  isActive!: boolean;

  @ApiPropertyOptional({
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isAdmissionOpen?: boolean;

  @ApiPropertyOptional({
    example: '2026-05-20',
  })
  @IsOptional()
  @IsDateString()
  admissionStartDate?: string;

  @ApiPropertyOptional({
    example: '2026-06-20',
  })
  @IsOptional()
  @IsDateString()
  admissionEndDate?: string;
}