import {
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
  IsEnum,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../../modules/users/enums/user-role.enum';

export class RegisterDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'User email address',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @ApiProperty({
    example: 'Password@123',
    description:
      'User password (min 8 characters, 1 uppercase, 1 lowercase, 1 number)',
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

  @ApiProperty({
    example: 'Doe',
    description: 'name',
  })
  @IsString()
  @IsNotEmpty({ message: 'name is required' })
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

  @ApiPropertyOptional({
    enum: UserRole,
    example: UserRole.APPLICANT,
    description: 'User role',
    default: UserRole.APPLICANT,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole = UserRole.APPLICANT;

  @ApiPropertyOptional({
    example: 'uuid-of-college',
    description: 'College ID (required for college role)',
  })
  @IsOptional()
  @IsUUID()
  collegeId?: string;

  // @ApiPropertyOptional({
  //   example: 'Government College',
  //   description: 'College name (required for college role)',
  // })
  // @IsOptional()
  // @IsString()
  // collegeName?: string;

  @ApiPropertyOptional({
    example: 'Admissions',
    description: 'Section name (required for section role)',
  })
  @IsOptional()
  @IsString()
  sectionName?: string;

  @ApiPropertyOptional({
    example: 'Admission Officer',
    description: 'Designation',
  })
  @IsOptional()
  @IsString()
  designation?: string;
}
