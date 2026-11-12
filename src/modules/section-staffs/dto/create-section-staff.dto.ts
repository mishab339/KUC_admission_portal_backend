// src/modules/section-staff/dto/create-section-staff.dto.ts

import {
  IsString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsDateString,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SectionName } from '@/modules/section-staffs/enum/section-name.enum';


export class CreateSectionStaffDto {
  @ApiProperty({ example: 'John Doe', description: 'Staff name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  staffName!: string;

  @ApiProperty({
    example: 'john.doe@university.edu',
    description: 'Official email address',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    enum: SectionName,
    example: SectionName.ADMISSION,
    description: 'Section name',
  })
  @IsEnum(SectionName)
  sectionName!: SectionName;

  @ApiPropertyOptional({
    example: 'Admission Officer',
    description: 'Designation/Position',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  designation?: string;

  @ApiPropertyOptional({ example: '9876543210', description: 'Phone number' })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({
    example: 'EMP001',
    description: 'Employee ID',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional({
    example: 'Academic Department',
    description: 'Department',
  })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    example: '2024-01-15',
    description: 'Date of joining',
  })
  @IsOptional()
  @IsDateString()
  dateOfJoining?: string;
}
