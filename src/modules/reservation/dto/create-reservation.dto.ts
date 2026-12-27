import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MaxLength,
  IsEnum,
} from 'class-validator';
import { NccCertificateType } from '@/modules/reservation/entities/applicant-reservation.entity';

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

  @IsOptional()
  @IsBoolean()
  hasRajyamudraOrNanmamudra?: boolean;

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

  @IsEnum(NccCertificateType)
  @IsOptional()
  nccCertificateType!: NccCertificateType | null;
  // Misc Details
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: 'Active nominee ID from GET /nominee' })
  @IsOptional()
  @IsUUID()
  nomineeTypeId?: string | null;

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
