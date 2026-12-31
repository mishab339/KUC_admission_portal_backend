import { BadRequestException } from '@nestjs/common';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from '@/modules/auth/services/auth.service';
import { UsersService } from '@/modules/users/users.service';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { IpAddress } from '@/modules/auth/decorator/ip-address.decorator';
import { string } from 'joi';
import { LocalAuthGuard } from '@/modules/auth/guards/local-auth.guard';
import { LoginDto } from '@/modules/auth/dto/login.dto';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { JwtRefreshAuthGuard } from '@/modules/auth/guards/jwt-refresh-auth.guard';
import { UpdateUserDto } from '@/modules/users/dto/update-user.dto';
import { UpdateProfileDto } from '@/modules/users/dto/update-profile.dto';
import { ChangePasswordDto } from '@/modules/auth/dto/change-password.dto';
import { ForgotApplicationNumberDto, ForgotPasswordDto } from '@/modules/auth/dto/forgot-password.dto';
import { ResetPasswordDto } from '@/modules/auth/dto/reset-password.dto';
import { VerifyEmailDto } from '@/modules/auth/dto/verify-email.dto';
import { ResendVerificationDto } from '@/modules/auth/dto/resend-verification.dto';
import { plainToInstance } from 'class-transformer';
import { MeResponseDto } from '@/modules/auth/dto/responses/me-response.dto';
import { LoginApplicantDto } from '@/modules/auth/dto/login-applicant.dto';
import { CaptchaService } from '@/modules/auth/services/captcha.service';
import { ApplicantAuthGuard } from '@/modules/auth/guards/applicant-jwt.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UsersService,
    private readonly captchaService: CaptchaService,
  ) {}

  // ==================== LOGIN ====================
  @Post('login')
  @Public()
  @UseGuards(LocalAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin, section and college login with email and password' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Login successful' })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid credentials',
  })
  @ApiBody({ type: LoginDto })
  async login(
    @Request() req,
    @IpAddress() ipAddress: string,
  ) {
    const result = await this.authService.login(req.user);

    // Log login activity
    await this.userService.updateLastLogin(req.user.id, ipAddress);

    return {
      statusCode: HttpStatus.OK,
      message: 'Login successful',
      data: result,
    };
  }

  @Post('login-applicant')
  @Public()
  @UseGuards(ApplicantAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login with applicationNumber, password and captcha',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Login successful' })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid credentials',
  })
  @ApiBody({ type: LoginApplicantDto })
  async applicantLogin(
    @Request() req,
    @IpAddress() ipAddress: string,
  ) {
    const result = await this.authService.login(req.user);

    // Log login activity
    await this.userService.updateLastLogin(req.user.id, ipAddress);

    return {
      statusCode: HttpStatus.OK,
      message: 'Login successful',
      data: result,
    };
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout current user' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Logout successful',
  })
  async logout(@CurrentUser('id') userId: string, @CurrentUser('sid') sid: string) {
    await this.authService.logout(userId, sid);
    return {
      statusCode: HttpStatus.OK,
      message: 'Logout successful',
    };
  }

  // ==================== REFRESH TOKEN ====================
  @Post('refresh')
  @Public()
  @UseGuards(JwtRefreshAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token refreshed successfully',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid refresh token',
  })
  async refreshTokens(@CurrentUser() user: any) {
    const tokens = await this.authService.refreshTokens(
      user.id,
      user.refreshToken,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Token refreshed successfully',
      data: tokens,
    };
  }

  // ==================== GET CURRENT USER ====================
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User retrieved successfully',
  })
  async getCurrentUser(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college?: { id: string; collegeCode: string; collegeName: string },
  ) {
    const user = await this.userService.findById(userId);

    return {
      statusCode: HttpStatus.OK,
      message: 'User retrieved successfully',
      data: {
        ...plainToInstance(MeResponseDto, user, { excludeExtraneousValues: true }),
        ...(college && { college }),
      },
    };
  }

  // ==================== UPDATE PROFILE ====================
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Profile updated successfully',
  })
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() updateDto: UpdateProfileDto,
  ) {
    const user = await this.userService.updateProfile(userId, updateDto);

    return {
      statusCode: HttpStatus.OK,
      message: 'Profile updated successfully',
      data: plainToInstance(MeResponseDto, user, { excludeExtraneousValues: true }),
    };
  }

  // ==================== CHANGE PASSWORD ====================
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change user password' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password changed successfully',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid current password',
  })
  @ApiBody({ type: ChangePasswordDto })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    await this.authService.changePassword(userId, changePasswordDto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Password changed successfully',
    };
  }

  // ==================== FORGOT PASSWORD ====================
  @Post('forgot-application-number')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email UG application numbers to the registered inbox' })
  async forgotApplicationNumber(@Body() request: ForgotApplicationNumberDto) {
    const valid = await this.captchaService.verify(request.captchaId, request.captchaValue);
    if (!valid) throw new BadRequestException('Invalid or expired captcha');
    await this.authService.sendApplicationNumberReminder(request.email);
    return {
      statusCode: HttpStatus.OK,
      message: 'If applications are registered to this email, check your inbox.',
    };
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password reset email sent',
  })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    await this.authService.forgotPassword(forgotPasswordDto.email, forgotPasswordDto.applicationNumber);
    return {
      statusCode: HttpStatus.OK,
      message: 'If the account exists, check the registered email for a password reset code',
    };
  }

  // ==================== RESET PASSWORD ====================
  @Post('reset-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password reset successful',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invalid or expired token',
  })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    await this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Password reset successful',
    };
  }

  // ==================== EMAIL VERIFICATION ====================
  @Post('verify-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Email verified successfully',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or expired verification token',
  })
  @ApiBody({ type: VerifyEmailDto })
  async verifyEmail(@Body() verifyEmailDto: VerifyEmailDto) {
    await this.authService.verifyEmail(verifyEmailDto.token);
    return {
      statusCode: HttpStatus.OK,
      message: 'Email verified successfully',
    };
  }

  // ==================== RESEND VERIFICATION EMAIL ====================
  @Post('resend-verification')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification link' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Verification email send',
  })
  @ApiBody({ type: ResendVerificationDto })
  async resendVerification(
    @Body() resendVerificationDto: ResendVerificationDto,
  ) {
    await this.authService.resendVerificationEmail(resendVerificationDto.email, resendVerificationDto.applicationNumber);
    return {
      statusCode: HttpStatus.OK,
      message:
        'Check your email for a verification code if your account is pending.',
    };
  }

  // ==================== CHECK EMAIL AVAILABILITY ====================
  @Post('check-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check whether an email is already registered' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Email availability checked',
  })
  async checkEmailAvailability(@Body('email') email: string) {
    const isAvailable = await this.authService.checkEmailAvailability(email);
    return {
      statusCode: HttpStatus.OK,
      data: {
        email,
        isAvailable,
      },
    };
  }

  // ==================== VALIDATE TOKEN ====================
  @Get('validate-token')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Validate if token is still valid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token is valid',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token is invalid or expired',
  })
  async validateToken(@CurrentUser() user: any) {
    return {
      statusCode: HttpStatus.OK,
      message: 'Token is valid',
      data: {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  // ==================== GET USER SESSIONS ====================
  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current session and its revocation reference' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sessions retrieved successfully',
  })
  async getSessions(@CurrentUser('id') userId: string, @CurrentUser('sid') sid: string) {
    const sessions = await this.authService.getUserSessions(userId, sid);
    return {
      statusCode: HttpStatus.OK,
      message: 'Sessions retrieved successfully',
      data: sessions,
    };
  }

  // ==================== REVOKE SESSION ====================
  @Post('sessions/:sessionId/revoke')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke the current session using the reference returned by GET /auth/sessions' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Session revoked successfully',
  })
  async revokeSession(
    @CurrentUser('id') userId: string,
    @CurrentUser('sid') sid: string,
    @Param('sessionId') sessionId: string,
  ) {
    await this.authService.revokeSession(userId, sid, sessionId);
    return {
      statusCode: HttpStatus.OK,
      message: 'Session revoked successfully',
    };
  }

  // ==================== REVOKE ALL SESSIONS ====================
  @Post('sessions/revoke-all')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke all sessions including the current session' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'All sessions revoked successfully',
  })
  async revokeAllSessions(@CurrentUser('id') userId: string) {
    await this.authService.revokeAllSessions(userId);
    return {
      statusCode: HttpStatus.OK,
      message: 'All sessions have been revoked',
    };
  }

  @Get('captcha')
  @Public()
  async getCaptcha() {
    const captcha = await this.captchaService.generateCaptcha();
    return {
      status: HttpStatus.OK,
      message: 'Successfully generated captcha',
      data: captcha,
    };
  }
}
