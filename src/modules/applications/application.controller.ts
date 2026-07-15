import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { application, Request } from 'express';
import { StudentAuthService } from './services/student-auth.service';
import { RegisterDto } from '../auth/dto/register.dto';
import { RegisterApplicantDto } from './dto/register-applicant.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginApplicantDto } from '../auth/dto/login-applicant.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { OtpType } from './enum/otp-type.enum';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Public } from '../auth/decorator/public.decorator';
import { getClientIp } from './utils/client-ip.util';
import { ApplicationService } from './services/application.service';
// import { Applicant } from './entities/applicant.entity';

@ApiTags('Application')
@Controller('application')
export class ApplicationController {
  constructor(
    private readonly authService: StudentAuthService,
    private readonly applicationService: ApplicationService,
  ) {}

  // @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new student applicant',
    description: `Registers a new student applicant with personal details.
    After successful registration:An application number is generated (format: APP{YEAR}{6-digit-sequence})
    `,
  })
  @ApiBody({ type: RegisterApplicantDto })
  @ApiResponse({
    status: 201,
    description: 'Registration successful. Mobile OTP sent.',
    // schema: {
    //   example: {
    //     success: true,
    //     message:
    //       'Registration successful. Your application number is APP2025000001. An OTP has been sent to your mobile number.',
    //     nextStep: 'verify-mobile-otp',
    //   },
    // },
  })
  @ApiResponse({
    status: 400,
    description: 'Validation error or passwords do not match',
  })
  @ApiResponse({
    status: 409,
    description: 'Email, mobile, or Aadhaar already registered',
  })
  async registerApplicant(
    @Body() registerDto: RegisterApplicantDto,
    @Req() req: Request,
  ) {
    console.log(registerDto);
    const result = await this.applicationService.register(
      registerDto,
      getClientIp(req),
    );
    return { success: true, ...result };
  }

  // @Post('verify-mobile-otp')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Verify mobile number via OTP',
  //   description:
  //     "Verifies the OTP sent to the applicant's mobile number. On success, an Aadhaar OTP is automatically triggered.",
  // })
  // @ApiBody({ type: VerifyOtpDto })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Mobile verified. Aadhaar OTP sent.',
  //   schema: {
  //     example: {
  //       success: true,
  //       message:
  //         'Mobile number verified successfully. An OTP has been sent to your Aadhaar-linked mobile.',
  //       nextStep: 'verify-aadhaar-otp',
  //     },
  //   },
  // })
  // @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  // @ApiResponse({ status: 429, description: 'Maximum OTP attempts reached' })
  // async verifyMobileOtp(@Body() dto: VerifyOtpDto, @Req() req: Request) {
  //   const result = await this.authService.verifyMobileOtp(
  //     dto,
  //     getClientIp(req),
  //   );
  //   return { success: true, ...result };
  // }

  // @Post('verify-aadhaar-otp')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Verify Aadhaar number via OTP',
  //   description:
  //     'Verifies the OTP sent to the Aadhaar-linked mobile. On success, the account is activated and the applicant can log in.',
  // })
  // @ApiBody({ type: VerifyOtpDto })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Aadhaar verified. Account activated.',
  //   schema: {
  //     example: {
  //       success: true,
  //       message: 'Aadhaar verified successfully. Your account is now active.',
  //       applicationNumber: 'APP2025000001',
  //     },
  //   },
  // })
  // @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  // @ApiResponse({ status: 429, description: 'Maximum OTP attempts reached' })
  // async verifyAadhaarOtp(@Body() dto: VerifyOtpDto, @Req() req: Request) {
  //   const result = await this.authService.verifyAadhaarOtp(
  //     dto,
  //     getClientIp(req),
  //   );
  //   return { success: true, ...result };
  // }

  //   @Post('login')
  //   @HttpCode(HttpStatus.OK)
  //   @ApiOperation({
  //     summary: 'Applicant login with application number, password, and captcha',
  //     description: `
  // Authenticates an applicant using their application number and password.
  // A valid captcha token (hCaptcha or reCAPTCHA v2) is required.

  // Security measures:
  // - Captcha verified before any DB lookup
  // - Account lockout after 5 consecutive failed attempts (15 min)
  // - JWT access token (15 min) + refresh token (30 days) issued on success
  //     `,
  //   })
  //   @ApiBody({ type: LoginApplicantDto })
  //   @ApiResponse({
  //     status: 200,
  //     description: 'Login successful. JWT token pair returned.',
  //     schema: {
  //       example: {
  //         success: true,
  //         accessToken: 'eyJhbGci...',
  //         refreshToken: 'eyJhbGci...',
  //         accessTokenExpiresIn: 900,
  //         refreshTokenExpiresIn: 2592000,
  //         applicant: {
  //           id: 'uuid',
  //           applicationNumber: 'APP2025000001',
  //           fullName: 'Aisha Rahman',
  //           email: 'aisha@example.com',
  //           status: 'active',
  //         },
  //       },
  //     },
  //   })
  //   @ApiResponse({ status: 400, description: 'Captcha verification failed' })
  //   @ApiResponse({
  //     status: 401,
  //     description: 'Invalid application number or password',
  //   })
  //   @ApiResponse({ status: 403, description: 'Account not active or blocked' })
  //   @ApiResponse({ status: 429, description: 'Account temporarily locked' })
  //   async login(@Body() dto: LoginApplicantDto, @Req() req: Request) {
  //     const result = await this.authService.login(dto, {
  //       ipAddress: getClientIp(req),
  //       userAgent: req.headers['user-agent'],
  //     });
  //     return { success: true, ...result };
  //   }

  // @Post('refresh')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Refresh access token using a refresh token',
  //   description:
  //     'Issues a new access + refresh token pair. The old refresh token is revoked (rotation). Detected reuse revokes all sessions.',
  // })
  // @ApiBody({ type: RefreshTokenDto })
  // @ApiResponse({
  //   status: 200,
  //   description: 'New token pair issued.',
  //   schema: {
  //     example: {
  //       success: true,
  //       accessToken: 'eyJhbGci...',
  //       refreshToken: 'eyJhbGci...',
  //       accessTokenExpiresIn: 900,
  //       refreshTokenExpiresIn: 2592000,
  //     },
  //   },
  // })
  // @ApiResponse({
  //   status: 401,
  //   description: 'Refresh token invalid, expired, or reused',
  // })
  // async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
  //   const result = await this.authService.refreshTokens(dto.refreshToken, {
  //     ipAddress: getClientIp(req),
  //     userAgent: req.header['user-agent'],
  //   });
  //   return { success: true, ...result };
  // }

  // @Post('resend-otp')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Resend OTP to mobile or Aadhaar-linked number',
  //   description:
  //     'Rate limited: 60s cooldown between resends, max 5 per hour per reference.',
  // })
  // @ApiBody({ type: ResendOtpDto })
  // @ApiResponse({
  //   status: 200,
  //   description: 'OTP resent.',
  //   schema: {
  //     example: {
  //       success: true,
  //       message: 'OTP sent to your mobile number',
  //       expiresInSeconds: 600,
  //     },
  //   },
  // })
  // @ApiResponse({
  //   status: 429,
  //   description: 'Cooldown active or hourly limit reached',
  // })
  // async resendOtp(@Body() dto: ResendOtpDto, @Req() req: Request) {
  //   const result = await this.authService.resendOtp(
  //     dto.reference,
  //     dto.type as OtpType,
  //     getClientIp(req),
  //   );

  //   return { success: true, ...result };
  // }

  // @Post('logout')
  // @HttpCode(HttpStatus.OK)
  // //   @UseGuards(ApplicantJwtGuard)
  // @ApiBearerAuth()
  // @ApiOperation({
  //   summary: 'Logout applicant and revoke all refresh tokens',
  //   description:
  //     'Revokes all active refresh tokens for the authenticated applicant.',
  // })
  // @ApiResponse({ status: 200, description: 'Logged out successfully.' })
  // @ApiResponse({ status: 401, description: 'Unauthorized' })
  // async logout(@CurrentUser() applicant: Applicant) {
  //   await this.authService.logout(applicant.id);
  //   return { success: true, message: 'Logged out successfully.' };
  // }

  // @Get('me')
  // // @UseGuards(ApplicantJwtGuard)
  // @ApiBearerAuth()
  // @ApiOperation({
  //   summary: 'Get authenticated applicant profile',
  //   description:
  //     'Returns the profile of the currently authenticated applicant.',
  // })
  // @ApiResponse({ status: 200, description: 'Applicant profile returned.' })
  // @ApiResponse({ status: 401, description: 'Unauthorized' })
  // getMe(@CurrentUser() applicant: Applicant) {
  //   return { success: true, data: applicant };
  // }
}
