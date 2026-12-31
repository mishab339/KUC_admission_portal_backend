import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

const Trim = () => Transform(({ value }) => typeof value === 'string' ? value.trim() : value);

export class CollegeStaffDetailsDto {
  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?\d[\d ()-]{5,18}\d$/)
  collegePhone!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(255)
  @IsEmail()
  collegeEmail!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  principalName!: string;

  @ApiPropertyOptional()
  @Trim()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?\d[\d ()-]{5,18}\d$/)
  principalPhone?: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @Matches(/^\d{10}$/)
  principalMobile!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(255)
  @IsEmail()
  principalEmail!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  coordinatorName!: string;

  @ApiPropertyOptional()
  @Trim()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?\d[\d ()-]{5,18}\d$/)
  coordinatorPhone?: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @Matches(/^\d{10}$/)
  coordinatorMobile!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(255)
  @IsEmail()
  coordinatorEmail!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  contactName!: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @Matches(/^\d{10}$/)
  contactMobile!: string;

  @ApiPropertyOptional()
  @Trim()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  contactDesignation?: string;
}
