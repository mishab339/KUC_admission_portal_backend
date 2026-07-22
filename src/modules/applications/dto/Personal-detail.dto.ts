// src/modules/personal-details/dto/submit-personal-details.dto.ts

import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsBoolean,
  IsDateString,
  IsInt,
  IsPositive,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { Gender } from '../enum/gender.enum';
// import {
//   Gender,
//   Nationality,
// } from '../entities/applicant-personal-details.entity';

/**
 * All required fields — used for final submission.
 * Inherits from SaveDraftDto intentionally NOT done here
 * to keep strict vs partial validation clearly separated.
 */
enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

export class SubmitPersonalDetailsDto {
  @ApiProperty({ example: 'Aisha Rahman' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  fullName!: string;

  @ApiProperty({ example: 'aisha@example.com' })
  @IsEmail()
  @IsNotEmpty()
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string;

  @ApiProperty({ example: '9876543210' })
  @IsNotEmpty()
  @Matches(/^[6-9]\d{9}$/, {
    message: 'contactNumber must be a valid 10-digit Indian mobile number',
  })
  contactNumber!: string;

  @ApiProperty({ enum: Gender })
  @IsEnum(Gender)
  gender!: Gender;

  @ApiProperty({ example: '2003-06-15' })
  @IsDateString()
  @IsNotEmpty()
  dateOfBirth!: string;

  @ApiProperty({ example: 'Rose Villa' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  houseName!: string;

  @ApiProperty({ example: 'MG Road' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  street!: string;

  @ApiProperty({ example: 'Thrissur' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  place!: string;

  @ApiProperty({ description: 'Is the applicant a Keralite?', example: true })
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  isKeralite!: boolean;

  @ApiProperty({ enum: Nationality })
  @IsEnum(Nationality)
  nationality!: Nationality;

  @ApiProperty({
    description: 'Land phone (optional but validated if provided)',
    required: false,
    example: '04872312345',
  })
  @Matches(/^\d{6,11}$/, { message: 'landPhone must be 6–11 digits' })
  @Transform(({ value }) => value || null)
  landPhone?: string;

  @ApiProperty({ description: 'District ID', example: 1 })
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  districtId!: number;

  @ApiProperty({ description: 'State ID', example: 11 })
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  stateId!: number;

  @ApiProperty({ description: 'Post office ID', example: 42 })
  @IsString()
  @IsNotEmpty()
  postOffice!: string;

  @ApiProperty({ example: '680001' })
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'pinCode must be exactly 6 digits' })
  pinCode!: string;

  @ApiProperty({ example: 'Mohammed Rahman' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  guardianName!: string;

  //   @ApiProperty({ example: 'Father' })
  //     @IsString()
  //     @IsNotEmpty()
  //     @MaxLength(50)
  //     @Transform(({ value }) => value?.trim())
  //     guardianRelationship!: string;

  //   @ApiProperty({ example: '9876543211' })
  //     @IsNotEmpty()
  //     @Matches(/^[6-9]\d{9}$/, { message: 'guardianContact must be a valid 10-digit Indian mobile number' })
  //     guardianContact!: string;
}
