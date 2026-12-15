import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { Type } from 'class-transformer';
import {
  IsOptional,
  IsUUID,
  IsEnum,
  IsInt,
  Min,
  IsNumber,
  IsBoolean,
  IsString,
} from 'class-validator';

export class UpdateCollegeCourseDto {
  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsEnum(CourseCategory)
  category?: CourseCategory;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  seatsCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  collegeSpecificFee?: number | null;
}
