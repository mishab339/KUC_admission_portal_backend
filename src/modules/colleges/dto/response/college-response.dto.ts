import { Expose, Type } from 'class-transformer';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import {
  DistrictResponseDto,
  StateResponseDto,
} from '@/modules/location/dto/response/location-response.dto';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';

export class CourseResponseDto {
  @Expose()
  id!: string;

  @Expose()
  courseCode!: string;

  @Expose()
  courseName!: string;
}

export class CollegeCourseResponseDto {
  @Expose()
  id!: string;

  @Expose()
  category!: CourseCategory;

  @Expose()
  seatCount!: number;

  @Expose()
  collegeSpecificFee!: number;

  @Expose()
  @Type(() => CourseResponseDto)
  course!: CourseResponseDto;
}

export class CollegeResponseDto {
  @Expose()
  id!: string;

  @Expose()
  collegeCode!: string;

  @Expose()
  collegeName!: string;

  @Expose()
  collegeCategory!: CollegeCategory;

  @Expose()
  communityCategory!: CollegeCommunityCategory;

  @Expose()
  isInCap!: boolean;

  @Expose()
  isActive!: boolean;

  @Expose()
  isAdmissionOpen!: boolean;

  @Expose()
  contactNumber!: string;

  @Expose()
  email!: string;

  @Expose()
  websiteUrl!: string | null;

  @Expose()
  logoUrl!: string | null;

  // Transform nested relations into clean DTO structures
  @Expose()
  @Type(() => StateResponseDto)
  state!: StateResponseDto;

  @Expose()
  @Type(() => DistrictResponseDto)
  district!: DistrictResponseDto;

  @Expose()
  @Type(() => CollegeCourseResponseDto)
  collegeCourses!: CollegeCourseResponseDto;
}
