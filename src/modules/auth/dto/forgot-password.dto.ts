import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiPropertyOptional({ description: 'Admin, college or section email only' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: 'Applicant login number', example: 'APP2025000001' })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  applicationNumber?: string;
}

export class ForgotApplicationNumberDto {
  @ApiProperty({ description: 'Email used during applicant registration' })
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  captchaId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  captchaValue!: string;
}
