import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Matches,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  ValidateIf,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { CourseType } from '@/modules/courses/enum/course-type.enum';

export class CreateCourseDto {
  @ApiPropertyOptional({
    example: 'MATH',
    nullable: true,
    description: 'Canonical subject code for section 7.3 ties',
  })
  @IsOptional()
  @Matches(/^[A-Z][A-Z0-9_]{0,19}$/)
  tieBreakerSubjectName?: string | null;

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
  @Transform(({ value }) => {
    if (typeof value === 'boolean') return value;
    return value === 'true';
  })
  isInCap!: boolean;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Eligibility rule in dynamic JSON format',
    example: {
      in: [
        'MATH',
        {
          var: 'subjectsStudied',
        },
      ],
    },
  })
  @IsOptional()
  @ValidateIf((_, value) => typeof value !== 'boolean')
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
    description: 'Index calculation rule in JSON Logic format',
    example: {
      '+': [
        {
          '*': [{ var: '12th_percentage' }, 0.6],
        },
        {
          '*': [{ var: 'entrance_score' }, 0.4],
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
    example: ['MATH', 'Physics', 'Chemistry'],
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
