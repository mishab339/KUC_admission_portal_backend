import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, Matches } from 'class-validator';
import { OtpType } from '@/modules/applications/enum/otp-type.enum';

export class VerifyOtpDto {
  @ApiProperty({
    description: 'The reference value — mobile number or Aadhaar number',
    example: '9876543210',
  })
  @IsString()
  @IsNotEmpty()
  reference!: string;

  @ApiProperty({
    description: 'Type of OTP being verified',
    enum: OtpType,
    example: OtpType.MOBILE,
  })
  @IsEnum(OtpType, { message: 'type must be one of: mobile, aadhaar, email' })
  type!: OtpType;

  @ApiProperty({
    description: '6-digit OTP received',
    example: '482910',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'OTP must be exactly 6 digits' })
  otp!: string;
}
