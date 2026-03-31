// src/modules/courses/dto/create-course-ai.dto.ts
import { IsString, IsNotEmpty, IsEnum, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CourseType } from '../enum/course-type.enum';

export class CreateCourseAIDto {
  @ApiProperty({ example: 'BSC001' })
  @IsString()
  @IsNotEmpty()
  courseCode: string;

  @ApiProperty({ example: 'Bachelor of Science in Mathematics' })
  @IsString()
  @IsNotEmpty()
  courseName: string;

  @ApiProperty({ enum: CourseType, example: CourseType.BSC })
  @IsEnum(CourseType)
  courseType: CourseType;

  @ApiProperty({ example: false })
  @IsBoolean()
  isInCap: boolean;

  @ApiProperty({
    example:
      'Applicant must have completed 12th standard with minimum 60% marks and Mathematics as a main subject. Age should be between 17-25 years.',
    description:
      'Natural language eligibility description (AI will generate rule)',
  })
  @IsString()
  @IsNotEmpty()
  eligibilityDescription: string;

  @ApiProperty({
    example:
      'Index is calculated as 60% weightage from 12th standard marks and 40% from entrance examination score',
    description:
      'Natural language index calculation description (AI will generate rule)',
  })
  @IsString()
  @IsNotEmpty()
  indexCalculationDescription: string;
}
