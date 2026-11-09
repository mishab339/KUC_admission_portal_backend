import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNegative,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UserStatus } from '@/modules/users/enums/user-status.enum';

export class CreateUserDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'User email address',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    example: 'Password@123',
    description: 'User password (min 8 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/, {
    message: 'Password must contain uppercase, lowercase, and number',
  })
  password!: string;

  // @ApiProperty({
  //   example: 'John',
  //   description: 'First name',
  // })
  // @IsString()
  // @IsNotEmpty({ message: 'First name is required' })
  // @MaxLength(100)
  // firstName!: string;

  // @ApiProperty({
  //   example: 'Doe',
  //   description: 'Last name',
  // })
  // @IsString()
  // @IsNotEmpty({ message: 'Last name is required' })
  // @MaxLength(100)
  // lastName!: string;

  @ApiProperty({
    example: 'John',
    description: 'First name',
  })
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Phone number',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone number must be 10 digits' })
  phoneNumber?: string;

  @ApiProperty({
    enum: UserRole,
    example: UserRole.APPLICANT,
    description: 'User role',
  })
  @IsEnum(UserRole)
  role!: UserRole;

  @ApiPropertyOptional({
    enum: UserStatus,
    example: UserStatus.ACTIVE,
    description: 'User status',
    default: UserStatus.PENDING_VERIFICATION,
  })
  @IsEnum(UserStatus)
  @IsOptional()
  status?: UserStatus;

  @ApiPropertyOptional({
    example: 'uuid-of-college',
    description: 'College ID (for college users)',
  })
  @IsOptional()
  @IsUUID()
  collegeId?: string;

  @ApiPropertyOptional({
    example: 'ABC College',
    description: 'College name (for college users)',
  })
  @IsOptional()
  @IsString()
  collegeName?: string;

  @ApiPropertyOptional({
    example: 'Admissions',
    description: 'Section name (for section users)',
  })
  @IsOptional()
  @IsString()
  sectionName?: string;

  @ApiPropertyOptional({
    example: 'Section Officer',
    description: 'Designation',
  })
  @IsOptional()
  @IsString()
  designation?: string;

  // @ApiPropertyOptional({
  //   example: '123 Main Street',
  //   description: 'Address',
  // })
  // @IsOptional()
  // @IsString()
  // address?: string;

  // @ApiPropertyOptional({
  //   example: 'Mumbai',
  //   description: 'City',
  // })
  // @IsOptional()
  // @IsString()
  // city?: string;

  // @ApiPropertyOptional({
  //   example: 'Maharashtra',
  //   description: 'State',
  // })
  // @IsOptional()
  // @IsString()
  // state?: string;

  // @ApiPropertyOptional({
  //   example: '400001',
  //   description: 'Pincode',
  // })
  // @IsOptional()
  // @IsString()
  // @Matches(/^[0-9]{6}$/, { message: 'Pincode must be 6 digits' })
  // pincode?: string;

  // @ApiPropertyOptional({
  //   example: '2000-01-01',
  //   description: 'Date of birth',
  // })
  // @IsOptional()
  // @IsDateString()
  // dateOfBirth?: string;

  // @ApiPropertyOptional({
  //   example: 'Male',
  //   description: 'Gender',
  // })
  // @IsOptional()
  // @IsString()
  // gender?: string;
}
