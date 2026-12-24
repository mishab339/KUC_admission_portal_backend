import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateAdmissionDto {}

export enum AdmissionDecisionType {
  TEMPORARY = 'TEMPORARY',
  PERMANENT = 'PERMANENT',
}
export class SubmitDecisionDto {
  @IsEnum(AdmissionDecisionType)
  decision!: AdmissionDecisionType;
}
export class VerifyDocumentsDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  remarks?: string;
}
export class CancelHigherOptionsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  optionIds!: string[];
}
export enum AdmissionClaim {
  CATEGORY = 'CATEGORY',
  EWS = 'EWS',
  PWBD = 'PWBD',
  NCC = 'NCC',
  NSS = 'NSS',
  SPC = 'SPC',
  SCOUTS = 'SCOUTS',
  EX_SERVICE = 'EX_SERVICE',
}
export class RemoveClaimDto {
  @IsEnum(AdmissionClaim)
  claim!: AdmissionClaim;

  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class EndAdmissionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  reason!: string;
}

export class ReviewWithdrawalDto {
  @IsUUID() requestId!: string;
  @IsBoolean() approve!: boolean;
  @IsOptional() @IsBoolean() duesCleared?: boolean;
  @IsOptional() @IsString() @Matches(/\S/) @MaxLength(1000) remarks?: string;
}
