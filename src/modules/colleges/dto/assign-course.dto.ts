import {
  ArrayNotEmpty,
  IsArray,
  IsUUID,
  IsInt,
  Max,
  Min,
  ValidateNested,
  IsOptional,
  IsNumber,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';

export class CourseAssignmentItemDto {
  @IsUUID('4')
  courseId!: string;

  @IsEnum(CourseCategory, {
    message: 'category must be either AIDED or UNAIDED',
  })
  category!: CourseCategory;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  seatsCount!: number; // e.g., 60 seats for this course in this college

  @IsOptional()
  @IsNumber()
  collegeSpecificFee?: number;
}

export class AssignCoursesToCollegeDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CourseAssignmentItemDto)
  courses!: CourseAssignmentItemDto[];
}
