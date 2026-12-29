import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { Type } from 'class-transformer';
import {
  IsOptional,
  ValidateIf,
  IsEnum,
  IsInt,
  Min,
  IsNumber,
  Max,
  IsString,
} from 'class-validator';

export class UpdateCollegeCourseDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  courseId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(CourseCategory)
  category?: CourseCategory;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  seatsCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  collegeSpecificFee?: number | null;
}
