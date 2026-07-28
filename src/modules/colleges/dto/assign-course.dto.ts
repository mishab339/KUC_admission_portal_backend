import { IsArray, IsUUID, IsInt, Min, ValidateNested, IsOptional, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CourseAssignmentItemDto {
  @IsUUID('4')
  courseId!: string;

  @IsInt()
  @Min(1)
  seatsCount!: number; // e.g., 60 seats for this course in this college

  @IsOptional()
  @IsNumber()
  collegeSpecificFee?: number;
}

export class AssignCoursesToCollegeDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseAssignmentItemDto)
  courses!: CourseAssignmentItemDto[];
}