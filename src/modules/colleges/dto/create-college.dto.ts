import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CollegeType } from '@/modules/colleges/enums/college-type.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { AssignCoursesToCollegeDto } from '@/modules/colleges/dto/assign-course.dto';
import { string } from 'joi';

// ============================================================================
// 1. NESTED COLLEGE COURSE DTO
// ============================================================================
export class CreateCollegeCourseDto {
  @ApiProperty({
    example: 'b11a2180-230f-4889-a2e2-9d3e81cb89fa',
    description: 'Course ID from the courses table',
  })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiProperty({
    enum: CourseCategory,
    example: CourseCategory.AIDED,
    description: 'Course seat allocation category (e.g., AIDED, UNAIDED)',
  })
  @IsEnum(CourseCategory)
  category!: CourseCategory;

  @ApiProperty({
    example: 60,
    description:
      'Seat count for this specific course and category in this college',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  seatsCount!: number;

  @ApiPropertyOptional({
    example: 15000.0,
    description: 'College-specific fee for this course and category',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  collegeSpecificFee?: number;

  @ApiPropertyOptional({
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ============================================================================
// 2. MAIN CREATE COLLEGE DTO
// ============================================================================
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
    name: 'collegeTypes',
    type: [String],
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '6ba7b810-9dad-41d1-80b4-00c04fd430c8',
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  collegeTypes!: string[];

  // @ApiPropertyOptional({
  //   example: ['uuid-1', 'uuid-2'],
  //   description: 'List of course IDs offered by college',
  //   isArray: true,
  // })
  // @IsOptional()
  // @IsArray()
  // courseIds?: string[];

  // @ApiPropertyOptional({
  //   example: [{ id: 'uuid-1', category: 'Aided' }],
  //   description: 'List of course objects or IDs offered by college',
  //   isArray: true,
  // })
  // @IsOptional()
  // @IsArray()
  // courses?: AssignCoursesToCollegeDto;

  // @ApiPropertyOptional({
  //   description: 'Mapping of course ID to category (Aided/Non-Aided)',
  // })
  // @IsOptional()
  // courseCategories?: Record<string, string>;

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

  @ApiPropertyOptional({
    type: [Number],
    description:
      'Caste master IDs of the community managing a backward minority aided college',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  managingCommunityCasteIds?: number[];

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

  // List of courses mapped to this college along with Aided/Unaided status
  @ApiPropertyOptional({
    type: [CreateCollegeCourseDto],
    description: 'Array of courses attached to this college',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateCollegeCourseDto)
  courses?: CreateCollegeCourseDto[];
}
