import { NomineeQuotaCode } from '@/modules/nominee/enum/nominee.enum';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class UpsertSeatCapacityConfigDto {
  @ApiPropertyOptional({
    description:
      'Academic year for which the seat capacity configuration applies',
    example: '2026-2027',
  })
  @IsString()
  @IsOptional()
  academicYear?: string;

  @ApiProperty({
    description:
      'Maximum total classroom capacity allowed (must be at least 1)',
    minimum: 1,
    example: 60,
  })
  @IsInt()
  @Min(1)
  maxClassroomCapacity!: number;

  @ApiPropertyOptional({
    description: 'Allow Economically Weaker Section (EWS) quota seats',
    example: true,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowEws?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Persons with Benchmark Disabilities (PwBD) quota seats',
    example: true,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowPwbd?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Sports quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowSports?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Transgender quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowTransgender?: boolean;

  @ApiPropertyOptional({
    description: 'New configurations default to one government children’s home seat at government and aided colleges only.',
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  allowGovtHome?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Nominee quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowNominees?: boolean;

  @ApiPropertyOptional({
    description: 'List of specific allowed nominee quota category codes',
    enum: NomineeQuotaCode,
    isArray: true,
    nullable: true,
    example: [NomineeQuotaCode.KLM],
  })
  @IsArray()
  @IsEnum(NomineeQuotaCode, { each: true })
  @IsOptional()
  allowedNomineeCodes?: NomineeQuotaCode[] | null;
}

export class BulkSeatCapacityConfigDto {
  @ApiPropertyOptional({
    description: 'Academic year for which the bulk configuration applies',
    example: '2026-2027',
  })
  @IsString()
  @IsOptional()
  academicYear?: string;

  @ApiProperty({
    description:
      "Extra seats added on top of each course's sanctioned seatsCount (e.g., +5)",
    minimum: 0,
    example: 5,
  })
  @IsInt()
  @Min(0)
  extraCapacityBuffer!: number;

  @ApiPropertyOptional({
    description: 'Allow Economically Weaker Section (EWS) quota seats',
    example: true,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowEws?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Persons with Benchmark Disabilities (PwBD) quota seats',
    example: true,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowPwbd?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Sports quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowSports?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Transgender quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowTransgender?: boolean;

  @ApiPropertyOptional({
    description: 'New configurations default to one government children’s home seat at government and aided colleges only.',
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  allowGovtHome?: boolean;

  @ApiPropertyOptional({
    description: 'Allow Nominee quota seats',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allowNominees?: boolean;

  @ApiPropertyOptional({
    description: 'List of specific allowed nominee quota category codes',
    enum: NomineeQuotaCode,
    isArray: true,
    nullable: true,
    example: ['KLM'],
  })
  @IsArray()
  @IsEnum(NomineeQuotaCode, { each: true })
  @IsOptional()
  allowedNomineeCodes?: NomineeQuotaCode[] | null;
}
