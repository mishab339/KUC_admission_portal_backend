import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { CourseType } from '../enum/course-type.enum';
import { Transform } from 'class-transformer';
import { EligibilityRule } from '../interfaces/eligibility.interface';
import { IndexCalculationRule } from '../interfaces/index.interface';

export class CreateCourseDto {
  @ApiProperty({ example: 'BSC001', description: 'Unique Course Code' })
  @IsString()
  @IsNotEmpty()
  courseCode!: string;

  @ApiProperty({
    example: 'Bachelor of science in mathematics',
    description: 'Course name',
  })
  @IsString()
  @IsNotEmpty()
  courseName!: string;

  @ApiProperty({
    enum: CourseType,
    example: CourseType.BSC,
    description: 'Type of course',
  })
  @IsEnum(CourseType)
  courseType!: CourseType;

  @ApiProperty({ example: 'false', description: 'Is IN CAP enabled' })
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  isInCap!: boolean;

  @ApiProperty({
    description: 'Eligibility rule in JSON format',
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
  @IsObject()
  eligibilityRule!: EligibilityRule;

  @ApiPropertyOptional({
    example: 'Minimum 60% in 12th standard',
    description: 'Human-readable eligibility description',
  })
  @IsString()
  @IsOptional()
  eligibilityDescription?: string;

  @ApiProperty({
    description: 'Index calculation rule in JSON format',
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
  @IsObject()
  indexCalculationRule!: IndexCalculationRule;

  @ApiPropertyOptional({
    example: '60% from 12th marks + 40% from entrance',
    description: 'Human-readable index calculation description',
  })
  @IsOptional()
  @IsString()
  indexCalculationDescription?: string;

  @ApiPropertyOptional({ example: '3', description: 'Duration in years' })
  @IsOptional()
  @IsInt()
  duration?: number;

  @ApiPropertyOptional({
    example: '100',
    description: 'Total seats availability',
  })
  @IsOptional()
  @IsInt()
  totalSeats?: number;

  @ApiPropertyOptional({ example: 50000, description: 'Course fee' })
  @IsOptional()
  @IsNumber()
  courseFee?: number;

  @ApiPropertyOptional({
    example: 'Comprehensive mathematical program',
    description: 'Course description',
  })
  @IsOptional()
  @IsString()
  courseDescription?: string;

  @ApiPropertyOptional({ example: ['Mathematics', 'physics', 'Chemistry'] })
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
    example: '2024-06-01',
    description: 'Admission start date',
  })
  @IsOptional()
  @IsDateString()
  admissionStartDate?: string;

  @ApiPropertyOptional({
    example: '2024-06-01',
    description: 'Admission End Date',
  })
  @IsOptional()
  @IsString()
  admissionEndDate?: string;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Additional metadata',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata? : Record<string, any>;
}
