// // src/modules/applications/dtos/submit-reservation.dto.ts
// import {
//   IsNotEmpty,
//   IsInt,
//   IsBoolean,
//   IsOptional,
//   IsEnum,
// } from 'class-validator';

// export enum CreamyLayerType {
//   CREAMY = 'creamy',
//   NON_CREAMY = 'non_creamy',
//   NOT_APPLICABLE = 'not_applicable',
// }

// export class SubmitReservationDto {
//   @IsNotEmpty()
//   @IsInt()
//   religionId!: number;

//   @IsNotEmpty()
//   @IsInt()
//   categoryId!: number;

//   @IsNotEmpty()
//   @IsInt()
//   casteId!: number;

//   @IsOptional()
//   @IsEnum(CreamyLayerType)
//   creamyLayerCategory?: CreamyLayerType = CreamyLayerType.NOT_APPLICABLE;

//   @IsOptional()
//   @IsBoolean()
//   isEligibleForCommunityReservation?: boolean = false;

//   @IsOptional()
//   @IsBoolean()
//   isOec?: boolean = false;

//   @IsOptional()
//   @IsBoolean()
//   isPwbd?: boolean = false;

//   @IsOptional()
//   @IsBoolean()
//   isEws?: boolean = false;
// }

import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateApplicantReservationDto {
  // Master References
  @IsInt()
  religionId!: number;

  @IsInt()
  categoryId!: number;

  @IsInt()
  casteId!: number;

  // Reservation Details
  @IsString()
  @MaxLength(50)
  creamyLayerCategory!: string;

  @IsBoolean()
  isEligibleForCommunityReservation!: boolean;

  @IsBoolean()
  isOec!: boolean;

  @IsBoolean()
  isPwbd!: boolean;

  @IsBoolean()
  isEws!: boolean;

  // Multi-select Weightages
  @IsBoolean()
  hasNss!: boolean;

  @IsBoolean()
  hasNcc!: boolean;

  @IsBoolean()
  hasSpc!: boolean;

  @IsBoolean()
  hasScouts!: boolean;

  @IsBoolean()
  isExServiceDependent!: boolean;

  // Optional Certificate Numbers (can be submitted during admission)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  nssCertNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  nccCertNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  spcCertNo?: string;

  // Misc Details
  @IsOptional()
  @IsInt()
  nomineeTypeId?: number;

  @IsBoolean()
  prefPrivate!: boolean;

  @IsBoolean()
  regularDegreeCompleted!: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  age?: number;

  @IsBoolean()
  isSportsQuota!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  sportsLevel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sportsItem?: string;
}