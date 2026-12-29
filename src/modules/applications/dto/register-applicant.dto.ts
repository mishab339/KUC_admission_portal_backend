import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Gender } from '@/modules/applications/enum/gender.enum';
import { FeeCategory } from '@/modules/applications/enum/fee-category.enum';

export class RegisterApplicantDto {
  @ApiProperty({
    description: 'Full name of the applicant',
    example: 'Aisha Rahman',
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }) => value?.trim())
  fullName!: string;

  @ApiProperty({
    description: 'Date of birth in ISO format (YYYY-MM-DD)',
    example: '2003-06-15',
  })
  @IsDateString()
  @IsNotEmpty()
  dateOfBirth!: string;

  @ApiProperty({
    description: 'Gender of the applicant',
    enum: Gender,
    example: Gender.FEMALE,
  })
  @IsEnum(Gender, { message: 'gender must be one of: male, female, other' })
  gender!: Gender;

  @ApiProperty({
    description: 'Valid email address',
    example: 'aisha.rahman@example.com',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty()
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string;

  @ApiProperty({
    description: '10-digit Indian mobile number (without country code)',
    example: '9876543210',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[6-9]\d{9}$/, {
    message: 'Mobile number must be a valid 10-digit Indian mobile number',
  })
  mobileNumber!: string;

  @ApiProperty({
    description: '12-digit Aadhaar number (digits only)',
    example: '234567890123',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{12}$/, {
    message: 'Aadhaar number must be exactly 12 digits',
  })
  aadhaarNumber!: string;

  @ApiProperty({
    description:
      'Deprecated. Registration fee is derived from reservation details.',
    required: false,
    enum: FeeCategory,
    example: FeeCategory.SEBC,
  })
  @IsOptional()
  @IsEnum(FeeCategory, {
    message: 'feeCategory must be one of: general, sc_st, sebc, pwd',
  })
  feeCategory?: FeeCategory;

  @ApiProperty({
    description:
      'Password: min 8 chars, must contain uppercase, lowercase, digit and special character',
    example: 'Secure@123',
    minLength: 8,
    maxLength: 64,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(64, { message: 'Password must not exceed 64 characters' })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&^#])[A-Za-z\d@$!%*?&^#]{8,}$/,
    {
      message:
        'Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character',
    },
  )
  password!: string;

  @ApiProperty({
    description: 'Must match the password field',
    example: 'Secure@123',
  })
  @IsString()
  @IsNotEmpty()
  confirmPassword!: string;
}
