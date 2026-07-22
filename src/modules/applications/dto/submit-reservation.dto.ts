// src/modules/applications/dtos/submit-reservation.dto.ts
import {
  IsNotEmpty,
  IsInt,
  IsBoolean,
  IsOptional,
  IsEnum,
} from 'class-validator';

export enum CreamyLayerType {
  CREAMY = 'creamy',
  NON_CREAMY = 'non_creamy',
  NOT_APPLICABLE = 'not_applicable',
}

export class SubmitReservationDto {
  @IsNotEmpty()
  @IsInt()
  religionId!: number;

  @IsNotEmpty()
  @IsInt()
  categoryId!: number;

  @IsNotEmpty()
  @IsInt()
  casteId!: number;

  @IsOptional()
  @IsEnum(CreamyLayerType)
  creamyLayerCategory?: CreamyLayerType = CreamyLayerType.NOT_APPLICABLE;

  @IsOptional()
  @IsBoolean()
  isEligibleForCommunityReservation?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isOec?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isPwbd?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isEws?: boolean = false;
}
