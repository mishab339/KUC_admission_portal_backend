// src/modules/personal-details/dto/save-draft.dto.ts

import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsInt,
  IsPositive,
  Length,
  Matches,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { Gender } from '../enum/gender.enum';

/**
 * All fields optional — used for save-draft (partial update).
 * The frontend sends only the fields the user has touched.
 */

enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

export class SaveDraftDto {
  @ApiPropertyOptional({
    description: 'Name of the applicant',
    example: 'Aisha Rahman',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'Email address',
    example: 'aisha@example.com',
  })
  @IsOptional()
  @IsEmail()
  @Transform(({ value }) => value?.toLowerCase().trim())
  email?: string;

  @ApiPropertyOptional({
    description: '10-digit mobile number',
    example: '9876543210',
  })
  @IsOptional()
  @Matches(/^[6-9]\d{9}$/, {
    message: 'contactNumber must be a valid 10-digit Indian mobile number',
  })
  contactNumber?: string;

  @ApiPropertyOptional({ enum: Gender, example: Gender.FEMALE })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({
    description: 'Date of birth (YYYY-MM-DD)',
    example: '2003-06-15',
  })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({
    description: 'House name / building name',
    example: 'Rose Villa',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  houseName?: string;

  @ApiPropertyOptional({
    description: 'Street / road name',
    example: 'MG Road',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  street?: string;

  @ApiPropertyOptional({ description: 'Place / locality', example: 'Thrissur' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  place?: string;

  @ApiPropertyOptional({
    description: 'Is the applicant a Keralite?',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  isKeralite?: boolean;

  @ApiPropertyOptional({ enum: Nationality, example: Nationality.INDIAN })
  @IsOptional()
  @IsEnum(Nationality)
  nationality?: Nationality;

  @ApiPropertyOptional({
    description: 'Land phone number (STD + number, max 11 digits)',
    example: '04872312345',
  })
  @IsOptional()
  @Matches(/^\d{6,11}$/, { message: 'landPhone must be 6–11 digits' })
  landPhone?: string;

  @ApiPropertyOptional({
    description: 'District ID from master list',
    example: 1,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  districtId?: number;

  @ApiPropertyOptional({
    description: 'State ID from master list',
    example: 11,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  stateId?: number;

  @ApiPropertyOptional({
    description: 'Post office ID from master list',
    example: 42,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  postOfficeId?: number;

  @ApiPropertyOptional({ description: '6-digit PIN code', example: '680001' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'pinCode must be exactly 6 digits' })
  pinCode?: string;

  @ApiPropertyOptional({
    description: "Guardian's full name",
    example: 'Mohammed Rahman',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  guardianName?: string;

  @ApiPropertyOptional({
    description: 'Relationship to guardian',
    example: 'Father',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  guardianRelationship?: string;

  @ApiPropertyOptional({
    description: "Guardian's 10-digit mobile number",
    example: '9876543211',
  })
  @IsOptional()
  @Matches(/^[6-9]\d{9}$/, {
    message: 'guardianContact must be a valid 10-digit Indian mobile number',
  })
  guardianContact?: string;
}
