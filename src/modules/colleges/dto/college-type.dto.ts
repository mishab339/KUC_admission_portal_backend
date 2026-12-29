import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCollegeTypeDto {
  @ApiProperty({
    description: 'Unique code for the course type (UG, PG, BED, DEPT)',
    example: 'UG',
    enum: ['UG', 'PG', 'BED', 'DEPT'],
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiProperty({
    description: 'Full name of the course type',
    example: 'Undergraduate',
    enum: ['Undergraduate', 'Postgraduate', 'Bachelor of Education', 'Department'],
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    description: 'Detailed description of the course type',
    example: 'Bachelor degree programs typically lasting 3 years',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Whether this course type is active and available for new admissions',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCollegeTypeDto extends PartialType(
  CreateCollegeTypeDto,
) {}