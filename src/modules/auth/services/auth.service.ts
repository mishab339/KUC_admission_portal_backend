import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '@/modules/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RegisterDto } from '@/modules/auth/dto/register.dto';
import * as crypto from 'crypto';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import * as bcrypt from 'bcrypt';
import { StringValue } from 'ms';
import { ChangePasswordDto } from '@/modules/auth/dto/change-password.dto';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { JwtPayload } from '@/modules/auth/interface/jwt-payload.interface';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    private userService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // ==================== REGISTRATION ====================
  async register(registerDto: RegisterDto, ipAddress?: string) {
    try {
      const existingUser = await this.userService.findByEmail(
        registerDto.email,
      );

      if (existingUser) {
        throw new ConflictException('Email already registered');
      }

      // Generate email verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      //Create user
      const user = await this.userService.create({
        ...registerDto,
        // name:`${registerDto.firstName} + ${registerDto.lastName}`,
        // name: registerDto.name,
        emailVerificationToken: verificationToken,
        emailVerificationExpires: verificationExpires,
        status: UserStatus.PENDING_VERIFICATION,
      });

      this.logger.log(`New user registered: ${user.email}`);

      return {
        id: user.id,
        email: user.email,
        // firstName: user.firstName,
        // lastName: user.lastName,
        name: user.name,
        role: user.role,
        message: 'Please check you email to verify your account',
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Registration error: ${error.message}`);
      }
      throw new BadRequestException('Registration failed');
    }
  }

  // ==================== LOGIN ====================

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userService.findByEmail(email);

    if (!user) {
      return null;
    }

    if (user.isLocked() && user.lockedUntil) {
      const lockTime = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 1000 / 60,
      );
      throw new UnauthorizedException(
        `Account is locked. Please try again in ${lockTime} minutes`,
      );
    }

    // Check account status
    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account has been suspended');
    }

    if (user.status === UserStatus.INACTIVE) {
      throw new UnauthorizedException('Account is inactive');
    }

    // validate password
    const isPasswordValid = await user.validatePassword(password);

    if (!isPasswordValid) {
      await this.userService.incrementLoginAttempt(user.id);
      return null;
    }

    // Reset login attempts on successful login
    await this.userService.resetLoginAttempts(user.id);

    const { password: _, ...result } = user;
    return result;
  }

  async validateApplicant(applicationNumber: string, password: string) {
    const applicant =
      await this.userService.findByApplicationNumber(applicationNumber);
    if (!applicant) {
      return null;
    }
    if (applicant.isLocked() && applicant.lockedUntil) {
      const lockTime = Math.ceil(
        (applicant.lockedUntil.getTime() - Date.now()) / 1000 / 60,
      );
      throw new UnauthorizedException(
        `Account is locked. Please try again in ${lockTime} minutes`,
      );
    }

    console.log(applicant);
    // Check account status
    if (applicant.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account has been suspended');
    }

    if (applicant.status === UserStatus.INACTIVE) {
      throw new UnauthorizedException('Account is inactive');
    }

    const isPasswordValid = await applicant.validatePassword(password);

    if (!isPasswordValid) {
      this.userService.incrementLoginAttempt(applicant.id);
      return null;
    }

    // Reset login attempts on successful login
    await this.userService.resetLoginAttempts(applicant.id);

    const { password: _, ...result } = applicant;

    return result;
  }

  async login(user: User) {
    let accessPayload: JwtPayload;

    accessPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const refreshPayload = {
      sub: user.id,
    };
    console.log(accessPayload);
    const accessToken = this.jwtService.sign(accessPayload);
    console.log(accessToken);
    const refreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
        '7d') as StringValue,
    });

    await this.userService.reactivateSession(user.id);
    // Hash and store refresh token
    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
    await this.userService.updateRefreshToken(user.id, hashedRefreshToken);

    this.logger.log(`User logged in: ${user.email}`);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status
      },
    };
  }

  // async applicantLogin(user: any) {
  //   const accessPayload = {
  //     sub: user.id,
  //     applicationNumber: user.applicationNumber,
  //     email: user.email,
  //     role: user.role,
  //   };

  //   const refreshPayload = {
  //     sub: user.id,
  //   };

  //   const accessToken = await this.jwtService.sign(accessPayload);
  //   const refreshToken = await this.jwtService.sign(refreshPayload, {
  //     secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
  //     expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
  //       '7d') as StringValue,
  //   });

  //   await this.userService.reactivateSession(user.id);
  //   // Hash and store refresh token
  //   const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
  //   await this.userService.updateRefreshToken(user.id, hashedRefreshToken);
  //   return {
  //     accessToken,
  //     refreshToken,
  //     user: {
  //       id: user.id,
  //       email: user.email,
  //       role: user.role,
  //       firstName: user.firstName,
  //       lastName: user.lastName,
  //       status: user.status,
  //     },
  //   };
  // }
  // ==================== LOGOUT ====================

  async logout(userId: string) {
    await this.userService.invalidateSession(userId);
    this.logger.log(`User logged out: ${userId}`);
    return { message: 'Logged out successfully' };
  }

  // ==================== REFRESH TOKENS ====================
  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.userService.findById(userId);
    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Access Denied');
    }

    const refreshTokenMatches = await bcrypt.compare(
      refreshToken,
      user.refreshToken,
    );

    if (!refreshTokenMatches) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const accessPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const refreshPayload = {
      sub: user.id,
    };
    const accessToken = this.jwtService.sign(accessPayload);
    const newRefreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
        '7d') as StringValue,
    });

    const hashedRefreshToken = await bcrypt.hash(newRefreshToken, 10);
    await this.userService.updateRefreshToken(userId, hashedRefreshToken);
    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  // ==================== CHANGE PASSWORD ====================
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const user = await this.userService.findById(userId);

    console.log(changePasswordDto);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // verify current password
    const isPasswordValid = await user.validatePassword(
      changePasswordDto.currentPassword,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }
    console.log(isPasswordValid);
    // Update password
    await this.userService.updatePassword(
      userId,
      changePasswordDto.newPassword,
    );

    // Invalidate all refresh tokens for security
    await this.userService.updateRefreshToken(userId, null);

    this.logger.log(`Password changed for user:${user.email}`);

    // TODO: Send password change notification email
    // await this.emailService.sendPasswordChangeNotification(user.email);

    return { message: 'Password changed successfully' };
  }

  // ==================== FORGOT PASSWORD ====================
  async forgotPassword(email: string) {
    const user = await this.userService.findByEmail(email);

    // Don't reveal if user exists or not (security best practice)
    if (!user) {
      this.logger.warn(
        `Password reset requested for non-existent email: ${email}`,
      );
      return;
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 1 * 60 * 60 * 1000); // 1 hour

    await this.userService.setPasswordResetToken(
      user.id,
      resetToken,
      resetExpires,
    );

    this.logger.log(`Password reset token generated for: ${user.email}`);
    // TODO: Send reset email
    // await this.emailService.sendPasswordResetEmail(user.email, resetToken);

    return { message: 'Password reset email sent' };
  }

  // ==================== RESET PASSWORD ====================

  async resetPassword(token: string, newPassword: string) {
    const user = await this.userService.findByResetToken(token);

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    if (user.resetPasswordExpires && user.resetPasswordExpires < new Date()) {
      throw new BadRequestException('Reset token has expired');
    }

    // Update password and clear reset token
    await this.userService.updatePassword(user.id, newPassword);
    await this.userService.clearPasswordResetToken(user.id);

    // Invalidate all refresh tokens
    await this.userService.updateRefreshToken(user.id, null);

    this.logger.log(`Password reset successful for: ${user.email}`);

    // TODO: Send password reset confirmation email
    // await this.emailService.sendPasswordResetConfirmation(user.email);

    return { message: 'Password reset successful' };
  }

  // ==================== EMAIL VERIFICATION ====================
  async verifyEmail(token: string) {
    const user = await this.userService.findByVerificationToken(token);

    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (
      user.emailVerificationExpires &&
      user.emailVerificationExpires < new Date()
    ) {
      throw new BadRequestException('Verification token has expired');
    }

    // Mark email as verified
    await this.userService.verifyEmail(user.id);

    this.logger.log(`Email verified for: ${user.email}`);

    // TODO: Send welcome email
    // await this.emailService.sendWelcomeEmail(user.email);

    return { message: 'Email verified successfully' };
  }

  // ==================== RESEND VERIFICATION ====================

  async resendVerificationEmail(email: string) {
    const user = await this.userService.findByEmail(email);

    if (!user) {
      // Don't reveal if user exists
      return;
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.userService.updateVerificationToken(
      user.id,
      verificationToken,
      verificationExpires,
    );

    this.logger.log(`Verification email resent to: ${user.email}`);

    // TODO: Send verification email
    // await this.emailService.sendVerificationEmail(user.email, verificationToken);

    return { message: 'Verification email sent' };
  }

  // ==================== CHECK EMAIL AVAILABILITY ====================

  async checkEmailAvailability(email: string): Promise<boolean> {
    const user = await this.userService.findByEmail(email);
    return !user;
  }

  // ==================== SESSION MANAGEMENT ====================
  async getUserSessions(userId: string) {
    // This is a placeholder - implement actual session tracking if needed
    // You might want to store sessions in Redis or a database table
    const user = await this.userService.findById(userId);

    return {
      currentSession: {
        userId: user.id,
        email: user.email,
        lastLogin: user.lastLoginAt,
        lastLoginIp: user.lastLoginIp,
      },
    };
  }

  async revokeSession(userId: string, sessionId: string) {
    // Placeholder for session revocation
    // Implement based on your session storage mechanism
    this.logger.log(`Session ${sessionId} revoked for user: ${userId}`);
    return { message: 'Session revoked' };
  }

  async revokeAllSessions(userId: string) {
    // Invalidate refresh token to logout from all devices
    await this.userService.updateRefreshToken(userId, null);
    this.logger.log(`All sessions revoked for user: ${userId}`);
    return { message: 'All sessions revoked' };
  }
}
