import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { CourseType } from '../enum/course-type.enum';

export class CreateCourseDto {
  @ApiProperty({ example: 'BSC001', description: 'Unique Course Code' })
  @IsString()
  @IsNotEmpty()
  courseCode!: string;

  @ApiProperty({
    example: 'Bachelor of Science in Mathematics',
    description: 'Course name',
  })
  @IsString()
  @IsNotEmpty()
  courseName!: string;

  @ApiProperty({
    enum: CourseType,
    example: CourseType.UG,
    description: 'Type of course',
  })
  @IsEnum(CourseType)
  courseType!: CourseType;

  @ApiProperty({ example: false, description: 'Is IN CAP enabled' })
  @IsBoolean()
<<<<<<< HEAD
  @Transform(({ value }) => {
    if (typeof value === 'boolean') return value;
    return value === 'true';
  })
=======
  @Transform(({ value }) => value === 'true' || value === true)
>>>>>>> c612aa251c9d81db80f405f7cc1cb85486c1414b
  isInCap!: boolean;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Eligibility rule in dynamic JSON format',
    example: {
      type: 'combination',
      operator: 'AND',
      conditions: [
        {
          field: '12_percentage',
          operator: '>=',
          value: 60,
          message: 'minimum 60% is required',
        },
      ],
    },
  })
  @IsOptional()
  @IsObject()
  eligibilityRule?: Record<string, any>;

  @ApiPropertyOptional({
    example: 'Minimum 60% in 12th standard',
    description: 'Human-readable eligibility description',
  })
  @IsOptional()
  @IsString()
  eligibilityDescription?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Index calculation rule in dynamic JSON format',
    example: {
      type: 'weighted',
      maxIndex: 100,
      components: [
        {
          name: '12th Percentage',
          field: '12th_percentage',
          weight: 0.6,
          maxValue: 100,
          mandatory: true,
        },
      ],
    },
  })
  @IsOptional()
  @IsObject()
  indexRule?: Record<string, any>;

  @ApiPropertyOptional({
    example: '60% from 12th marks + 40% from entrance',
    description: 'Human-readable index calculation description',
  })
  @IsOptional()
  @IsString()
  indexCalculationDescription?: string;

  @ApiPropertyOptional({ example: 3, description: 'Duration in years' })
  @IsOptional()
  @IsInt()
  @Min(0)
  duration?: number;

  @ApiPropertyOptional({
    example: 100,
    description: 'Total seats availability',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  totalSeats?: number;

  @ApiPropertyOptional({ example: 50000, description: 'Course fee' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  courseFee?: number;

  @ApiPropertyOptional({
    example: 'Comprehensive mathematical program',
    description: 'Course description',
  })
  @IsOptional()
  @IsString()
  courseDescription?: string;

  @ApiPropertyOptional({
    example: ['Mathematics', 'Physics', 'Chemistry'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subjects?: string[];

  @ApiPropertyOptional({ example: true, description: 'Is course active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Is admission open',
  })
  @IsOptional()
  @IsBoolean()
  isAdmissionOpen?: boolean;

  @ApiPropertyOptional({
    example: '2026-06-01',
    description: 'Admission start date',
  })
  @IsOptional()
  @IsDateString()
  admissionStartDate?: string;

  @ApiPropertyOptional({
    example: '2026-06-30',
    description: 'Admission end date',
  })
  @IsOptional()
  @IsDateString()
  admissionEndDate?: string;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Additional metadata',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
