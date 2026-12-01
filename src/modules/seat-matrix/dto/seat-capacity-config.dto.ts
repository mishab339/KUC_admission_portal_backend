import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class UpsertSeatCapacityConfigDto {
  @IsUUID()
  collegeCourseId!: string;

  @IsString()
  @IsOptional()
  academicYear?: string;

  @IsInt()
  @Min(1)
  maxClassroomCapacity!: number;

  @IsBoolean()
  @IsOptional()
  allowEws?: boolean;

  @IsBoolean()
  @IsOptional()
  allowPwbd?: boolean;

  @IsBoolean()
  @IsOptional()
  allowSports?: boolean;

  @IsBoolean()
  @IsOptional()
  allowTransgender?: boolean;

  @IsBoolean()
  @IsOptional()
  allowGovtHome?: boolean;

  @IsBoolean()
  @IsOptional()
  allowNominees?: boolean;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  allowedNomineeCodes?: SeatQuotaCategory[] | null;
}

export class BulkSeatCapacityConfigDto {
  @IsUUID()
  collegeId!: string;

  @IsString()
  @IsOptional()
  academicYear?: string;

  /** Extra seats added on top of each course's sanctioned seatsCount (e.g., +5) */
  @IsInt()
  @Min(0)
  extraCapacityBuffer!: number;

  @IsBoolean()
  @IsOptional()
  allowEws?: boolean;

  @IsBoolean()
  @IsOptional()
  allowPwbd?: boolean;

  @IsBoolean()
  @IsOptional()
  allowSports?: boolean;

  @IsBoolean()
  @IsOptional()
  allowTransgender?: boolean;

  @IsBoolean()
  @IsOptional()
  allowGovtHome?: boolean;

  @IsBoolean()
  @IsOptional()
  allowNominees?: boolean;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  allowedNomineeCodes?: SeatQuotaCategory[] | null;
}