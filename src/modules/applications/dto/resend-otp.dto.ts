import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { OtpType } from '../enum/otp-type.enum';

export class ResendOtpDto {
  @ApiProperty({
    description: 'The reference value — mobile number or Aadhaar number',
    example: '9876543210',
  })
  @IsString()
  @IsNotEmpty()
  reference!: string;

  @ApiProperty({
    description: 'Type of OTP to resend',
    enum: OtpType,
    example: OtpType.MOBILE,
  })
  @IsEnum(OtpType)
  type!: OtpType;
}
