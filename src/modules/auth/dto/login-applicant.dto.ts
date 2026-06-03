import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class LoginApplicantDto {
  @ApiProperty({
    description:
      'Application number issued during registration (e.g. APP2025000001)',
    example: 'APP2025000001',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^APP\d{4}\d{6}$/, {
    message:
      'Invalid application number format. Expected: APP{YEAR}{6-digit sequence}',
  })
  applicationNumber!: string;

  @ApiProperty({
    description: 'Account password',
    example: 'Secure@123',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;

  // @ApiProperty({
  //   description: 'Captcha response token from hCaptcha / reCAPTCHA',
  //   example: 'P1_eyJ0eXBlIjoiUE...',
  // })
  // @IsString()
  // @IsNotEmpty({ message: 'Captcha token is required' })
  // captchaToken!: string;

  // @

  @IsString()
  @IsNotEmpty()
  captchaId!: string;

  @IsString()
  @IsNotEmpty()
  captchaValue!: string;
}
