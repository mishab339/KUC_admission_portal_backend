import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({
    enum: AdmissionDecisionType,
    example: 'PERMANENT',
    description: 'First preference requires permanent admission.',
  })
  decision!: AdmissionDecisionType;
}
export class VerifyDocumentsDto {
  @ApiProperty({type:[String], description: 'Codes actually verified from the college document checklist'})
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  verifiedDocumentCodes!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ maxLength: 1000, example: 'Originals checked.' })
  remarks?: string;
}
export class CancelHigherOptionsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  @ApiProperty({
    type: [String],
    minItems: 1,
    uniqueItems: true,
    example: ['75ec810b-0447-4a87-b34f-bcdf6e735147'],
    description: 'Distinct higher preference option UUIDs to cancel.',
  })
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
  @ApiProperty({ enum: AdmissionClaim, example: 'EWS' })
  claim!: AdmissionClaim;

  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  @ApiProperty({ maxLength: 500, example: 'Certificate is invalid.' })
  reason!: string;
}

export class EndAdmissionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  @ApiProperty({ maxLength: 1000, example: 'Joining another institution.' })
  reason!: string;
}

export class ReviewWithdrawalDto {
  @ApiProperty({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
    description: 'Pending withdrawal request ID, not the allotment ID.',
  })
  @IsUUID()
  requestId!: string;
  @ApiProperty({ example: true })
  @IsBoolean()
  approve!: boolean;
  @ApiPropertyOptional({
    example: true,
    description: 'Must be true for approval or issuance.',
  })
  @IsOptional()
  @IsBoolean()
  duesCleared?: boolean;
  @ApiPropertyOptional({
    maxLength: 1000,
    description: 'Required for rejection.',
    example: 'Return library books first.',
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  remarks?: string;
}
