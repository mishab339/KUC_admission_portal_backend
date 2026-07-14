import {
  IsString,
  IsOptional,
  MaxLength,
  Matches,
  IsDateString,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
  // @ApiPropertyOptional({
  //   example: 'John',
  //   description: 'First name',
  // })
  // @IsOptional()
  // @IsString()
  // @MaxLength(100)
  // firstName?: string;

  // @ApiPropertyOptional({
  //   example: 'Doe',
  //   description: 'Last name',
  // })
  // @IsOptional()
  // @IsString()
  // @MaxLength(100)
  // lastName?: string;

  @ApiPropertyOptional({
    example: 'Doe',
    description: 'name',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Phone number',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone number must be 10 digits' })
  phoneNumber?: string;

  // @ApiPropertyOptional({
  //   example: '123 Main Street, City',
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
  // @MaxLength(100)
  // city?: string;

  // @ApiPropertyOptional({
  //   example: 'Maharashtra',
  //   description: 'State',
  // })
  // @IsOptional()
  // @IsString()
  // @MaxLength(100)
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
