import { Expose, Type } from 'class-transformer';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import {
  DistrictResponseDto,
  StateResponseDto,
} from '@/modules/location/dto/response/location-response.dto';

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

  // Internal audit fields (createdBy, updatedBy, deletedAt, userId, etc.)
  // are omitted by default!
}
