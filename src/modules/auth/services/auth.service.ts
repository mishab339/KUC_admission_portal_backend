import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { MailServices } from '@/modules/mail/mail.service';
import { randomBytes, createHash } from 'node:crypto';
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
    private readonly staff: SectionStaffServices,
    private readonly verificationMail: MailServices,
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
        email: registerDto.email,
        name: registerDto.name,
        password: registerDto.password,
        mobileNumber: registerDto.phoneNumber,
        role: UserRole.APPLICANT,
        // name:`${registerDto.firstName} + ${registerDto.lastName}`,
        // name: registerDto.name,
        emailVerificationToken: createHash('sha256')
          .update(verificationToken)
          .digest('hex'),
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
        verificationSent: await this.verificationMail.sendVerificationCode(
          user.email,
          verificationToken,
        ),
        message:
          'Verify your email before signing in. Request a new code if needed.',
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

    if (user.status !== UserStatus.ACTIVE) {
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

    // Check account status
    if (applicant.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account has been suspended');
    }

    if (
      applicant.status !== UserStatus.ACTIVE ||
      applicant.role !== UserRole.APPLICANT
    ) {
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
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedException();
    if (user.role === UserRole.SECTION)
      await this.staff.requireActiveStaff(user.id);
    const { accessToken, refreshToken, digest } = this.issueTokens(user);
    await this.userService.startSession(user.id, digest);
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }

  private issueTokens(user: User) {
    const refreshToken = this.jwtService.sign(
      {
        sub: user.id,
        jti: crypto.randomUUID(),
        kind: 'refresh',
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
          '7d') as StringValue,
      },
    );

    const digest = createHash('sha256').update(refreshToken).digest('hex');
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      kind: 'access',
      sid: createHash('sha256').update(digest).digest('hex'),
    });
    return { accessToken, refreshToken, digest };
  }

  // ==================== LOGOUT ====================

  async logout(userId: string) {
    await this.userService.invalidateSession(userId);
    this.logger.log(`User logged out: ${userId}`);
    return { message: 'Logged out successfully' };
  }

  // ==================== REFRESH TOKENS ====================
  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.userService.findById(userId);
    if (
      !user ||
      user.isRevoked ||
      user.status !== UserStatus.ACTIVE ||
      !user.refreshToken
    ) {
      throw new UnauthorizedException('Access Denied');
    }

    if (user.role === UserRole.SECTION)
      await this.staff.requireActiveStaff(user.id);
    const previous = createHash('sha256').update(refreshToken).digest('hex');
    if (previous !== user.refreshToken) throw new UnauthorizedException();
    const next = this.issueTokens(user);
    await this.userService.rotateSession(user.id, previous, next.digest);
    return { accessToken: next.accessToken, refreshToken: next.refreshToken };
  }

  // ==================== CHANGE PASSWORD ====================
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const user = await this.userService.findById(userId);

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
      createHash('sha256').update(resetToken).digest('hex'),
      resetExpires,
    );

    this.logger.log(`Password reset token generated for: ${user.email}`);
    // TODO: Send reset email
    await this.verificationMail.sendMail({
      to: user.email,
      subject: 'Reset your admission portal password',
      text: 'Enter this password reset code in the portal: ' + resetToken,
    });

    return { message: 'Password reset email sent' };
  }

  // ==================== RESET PASSWORD ====================

  async resetPassword(token: string, newPassword: string) {
    const digest = createHash('sha256').update(token).digest('hex');
    await this.userService.consumePasswordReset(digest, newPassword);
    return { message: 'Password reset successful' };
  }

  // ==================== EMAIL VERIFICATION ====================
  async verifyEmail(token: string) {
    const user = await this.userService.findByVerificationToken(
      createHash('sha256').update(token).digest('hex'),
    );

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
    await this.userService.verifyEmail(user.id, user.emailVerificationToken!);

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

    if (
      user.status !== UserStatus.PENDING_VERIFICATION ||
      user.isEmailVerified
    ) {
      return;
    }

    // Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.userService.updateVerificationToken(
      user.id,
      createHash('sha256').update(verificationToken).digest('hex'),
      verificationExpires,
    );

    this.logger.log(`Verification email resent to: ${user.email}`);

    return {
      verificationSent: await this.verificationMail.sendVerificationCode(
        user.email,
        verificationToken,
      ),
    };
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
