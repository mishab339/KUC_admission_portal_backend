import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { MailServices } from '@/modules/mail/mail.service';
import { createHash } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '@/modules/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { StringValue } from 'ms';
import { ChangePasswordDto } from '@/modules/auth/dto/change-password.dto';
import { User } from '@/modules/users/entities/user.entity';
import { CollegeService } from '@/modules/colleges/services/colleges.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { JwtPayload } from '@/modules/auth/interface/jwt-payload.interface';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    private readonly collegeService: CollegeService,
    private readonly staff: SectionStaffServices,
    private readonly verificationMail: MailServices,
    private userService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // ==================== LOGIN ====================

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userService.findStaffByEmail(email);

    if (!user || user.role === UserRole.APPLICANT) {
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
    if (!applicant?.applications?.[0]) {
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
      await this.userService.incrementLoginAttempt(applicant.id);
      return null;
    }

    // Reset login attempts on successful login
    await this.userService.resetLoginAttempts(applicant.id);

    const { password: _, applications, ...result } = applicant;
    const selectedApplication = applications[0];
    return {
      ...result,
      applicationId: selectedApplication.id,
      applicationNumber: selectedApplication.applicationNumber,
    };
  }

  async login(
    user: User & { applicationId?: string; applicationNumber?: string },
  ) {
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedException();
    if (user.role === UserRole.SECTION)
      await this.staff.requireActiveStaff(user.id);
    const college = user.role === UserRole.COLLEGE
      ? await this.collegeService.requireActiveCollege(user.id)
      : undefined;
    const { accessToken, refreshToken, digest } = this.issueTokens(user);
    await this.userService.startSession(user.id, digest);
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        ...(college && { college }),
        ...(user.role === UserRole.APPLICANT && {
          applicationId: user.applicationId,
          applicationNumber: user.applicationNumber,
        }),
        email: user.email,
        role: user.role,
        name: user.name,
        phoneNumber: user.mobileNumber ?? null,
        isActive: user.status === UserStatus.ACTIVE,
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

  async logout(userId: string, sid: string) {
    const user = await this.userService.findById(userId);
    if (!user.refreshToken || createHash('sha256').update(user.refreshToken).digest('hex') !== sid)
      throw new UnauthorizedException('Session expired');
    await this.userService.invalidateSession(userId, user.refreshToken);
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
    if (user.role === UserRole.COLLEGE)
      await this.collegeService.requireActiveCollege(user.id);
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
    if (changePasswordDto.currentPassword === changePasswordDto.newPassword)
      throw new BadRequestException('Choose a different new password');
    await this.userService.updatePassword(user, changePasswordDto.newPassword);

    return { message: 'Password changed successfully' };
  }

  // ==================== FORGOT PASSWORD ====================
  private findRecoveryAccount(email?: string, applicationNumber?: string) {
    if (applicationNumber && email === undefined) {
      return this.userService.findByApplicationNumber(applicationNumber);
    }
    if (email && applicationNumber === undefined)
      return this.userService.findStaffByEmail(email);
    throw new BadRequestException(
      'Provide either an application number or a staff email',
    );
  }

  async sendApplicationNumberReminder(email: string) {
    const matches = await this.userService.findApplicationNumbersByEmail(email);
    const registeredEmail = matches.find(
      (account) => account.email.toLowerCase() === email.toLowerCase(),
    )?.email;
    if (!registeredEmail) return;

    const numbers = matches
      .filter(
        (account) =>
          account.email.toLowerCase() === registeredEmail.toLowerCase(),
      )
      .map((account) => account.applicationNumber);
    await this.verificationMail.sendMail({
      to: registeredEmail,
      subject: 'Your admission application numbers',
      text:
        'Application numbers registered to this email address:\n' +
        numbers.join('\n'),
    });
  }

  async forgotPassword(email?: string, applicationNumber?: string) {
    const user = await this.findRecoveryAccount(email, applicationNumber);

    // Don't reveal if user exists or not (security best practice)
    if (!user) {
      this.logger.warn('Password reset requested for an unknown account');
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

    this.logger.log('Password reset token generated');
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

    this.logger.log('Email verified');

    // TODO: Send welcome email
    // await this.emailService.sendWelcomeEmail(user.email);

    return { message: 'Email verified successfully' };
  }

  // ==================== RESEND VERIFICATION ====================

  async resendVerificationEmail(email?: string, applicationNumber?: string) {
    const user = await this.findRecoveryAccount(email, applicationNumber);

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

    this.logger.log('Verification email resent');

    return {
      verificationSent: await this.verificationMail.sendVerificationCode(
        user.email,
        verificationToken,
      ),
    };
  }

  // ==================== CHECK EMAIL AVAILABILITY ====================

  async checkEmailAvailability(email: string): Promise<boolean> {
    return this.userService.isEmailAvailable(email);
  }

  // ==================== SESSION MANAGEMENT ====================
  async getUserSessions(userId: string, sid: string) {
    const user = await this.userService.findById(userId);
    return {
      currentSession: {
        sessionId: this.sessionReference(sid),
        userId: user.id,
        email: user.email,
        lastLogin: user.lastLoginAt,
        lastLoginIp: user.lastLoginIp,
      },
    };
  }

  // Keep the JWT session identifier out of request URLs.
  private sessionReference(sid: string) {
    return createHash('sha256').update(sid).digest('hex');
  }

  async revokeSession(userId: string, sid: string, sessionId: string) {
    if (sessionId !== this.sessionReference(sid))
      throw new NotFoundException('Session not found');
    await this.logout(userId, sid);
  }

  async revokeAllSessions(userId: string) {
    await this.userService.updateRefreshToken(userId, null);
    return { message: 'All sessions revoked' };
  }
}
