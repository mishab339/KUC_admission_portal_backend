import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../../users/entities/user.entity';
import { DataSource, Repository } from 'typeorm';
// import { OtpService } from './otp.service';
// import { TokenService } from './token.service';

import { ApplicationNumberService } from './application-number.service';
import { RegisterApplicantDto } from '../dto/register-applicant.dto';
// import { Applicant } from '../entities/applicant.entity';
import {
  LOCKOUT_MINUTES,
  MAX_LOGIN_ATTEMPTS,
} from '../constants/application.constants';
import { BCRYPT_ROUNDS } from '../.../../../../common/constants/bcrypt.constant';
import {
  // ApplicantStatus,
  ApplicationStatus,
} from '../enum/application-status.enum';
import { OtpType } from '../enum/otp-type.enum';
import { VerifyOtpDto } from '../dto/verify-otp.dto';
// import { VerificationStatus } from '../enum/verification-status.enum';
import { LoginApplicantDto } from '../../auth/dto/login-applicant.dto';
import { TooManyRequestsException } from '../../../common/exceptions/too-many-request.exception';
import { UserRole } from '../../users/enums/user-role.enum';
import { Application } from '../entities/application.entity';
import { ApplicantPersonalDetails } from '../entities/applicant-personal-detail.entity';
import { ApplicationType } from '../enum/application-type.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { FeeCategory } from '../enum/fee-category.enum';
import { dot } from 'node:test/reporters';

@Injectable()
export class StudentAuthService {
  private readonly logger = new Logger(StudentAuthService.name);
  constructor(
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ApplicantPersonalDetails)
    private readonly personalDetailsRepo: Repository<ApplicantPersonalDetails>,

    private readonly dataSource: DataSource,
    // private readonly otpService: OtpService,
    // private readonly tokenService: TokenService,
    // private readonly captchaService: CaptchaService,
    private readonly appNumberService: ApplicationNumberService,
  ) {}

  async register(
    registerDto: RegisterApplicantDto,
    ipAddress: string,
  ): Promise<{ message: string; nextStep: string }> {
    // 1. Validate passwords match
    if (registerDto.password !== registerDto.confirmPassword) {
      throw new BadRequestException(
        'Password and confirm password do not match.',
      );
    }
    // 2. Check uniqueness (email, mobile, Aadhaar) — single query
    await this.assertUserUnique(registerDto.email, registerDto.mobileNumber);
    await this.assertAadhaarUnique(registerDto.aadhaarNumber);

    let applicationNumber: string;
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const [passwordHash, generatedApplicationNumber] = await Promise.all([
        bcrypt.hash(registerDto.password, BCRYPT_ROUNDS),
        this.appNumberService.generate(queryRunner.manager),
      ]);

      applicationNumber = generatedApplicationNumber;

      const user = queryRunner.manager.create(User, {
        name: registerDto.fullName.trim(),
        email: registerDto.email,
        applicationNumber,
        phoneNumber: registerDto.mobileNumber.trim(),
        role: UserRole.APPLICANT,
        password: passwordHash,
      });

      await queryRunner.manager.save(user);

      const application = queryRunner.manager.create(Application, {
        userId: user.id,
        applicationType: ApplicationType.UG,
        applicationNumber,
        status: ApplicationStatus.DRAFT,
        currentStep: ApplicationSteps.STEP_1_PERSONAL,
        feeCategory: registerDto.feeCategory,
      });

      await queryRunner.manager.save(application);

      const personalDetails = queryRunner.manager.create(
        ApplicantPersonalDetails,
        {
          applicationId: application.id,
          fullName: registerDto.fullName,
          dateOfBirth: registerDto.dateOfBirth,
          email: registerDto.email,
          gender: registerDto.gender,
          mobileNumber: registerDto.mobileNumber,
          aadhaarNumber: registerDto.aadhaarNumber,
        },
      );

      await queryRunner.manager.save(personalDetails);

      await queryRunner.commitTransaction();

      this.logger.log(`Applicant registered: ${applicationNumber}`);
    } catch (error) {
      await queryRunner.rollbackTransaction();

      throw error;
    } finally {
      await queryRunner.release();
    }
    // 5. Send mobile OTP as first verification step
    // await this.otpService.sendOtp(dto.mobileNumber, OtpType.MOBILE, ipAddress);

    return {
      message: `Registration successful. Your application number is ${applicationNumber}. An OTP has been sent to your mobile number for verification.`,
      nextStep: 'verify-mobile-otp',
    };
  }

  // async verifyMobileOtp(
  //   dto: VerifyOtpDto,
  //   ipAddress: string,
  // ): Promise<{ message: string; nextStep: string }> {
  //   await this.otpService.verifyOtp(
  //     dto.reference,
  //     OtpType.MOBILE,
  //     dto.otp,
  //     ipAddress,
  //   );
  //   const applicant = await this.findApplicantByMobile(dto.reference);
  //   applicant.mobileVerificationStatus = VerificationStatus.VERIFIED;
  //   await this.applicantRepo.save(applicant);
  //   // Trigger Aadhaar OTP automatically
  //   await this.otpService.sendOtp(
  //     applicant.aadhaarNumber,
  //     OtpType.AADHAAR,
  //     ipAddress,
  //   );
  //   return {
  //     message:
  //       'Mobile number verified successfully. An OTP has been sent to your Aadhaar-linked mobile for verification.',
  //     nextStep: 'verify-aadhaar-otp',
  //   };
  // }

  // async verifyAadhaarOtp(
  //   dto: VerifyOtpDto,
  //   ipAddress: string,
  // ): Promise<{ message: string; applicationNumber: string }> {
  //   await this.otpService.verifyOtp(
  //     dto.reference,
  //     OtpType.AADHAAR,
  //     dto.otp,
  //     ipAddress,
  //   );

  //   const applicant = await this.findApplicantByAadhaar(dto.reference);
  //   applicant.aadhaarVerificationStatus = VerificationStatus.VERIFIED;
  //   applicant.status = ApplicantStatus.ACTIVE;

  //   await this.applicantRepo.save(applicant);
  //   this.logger.log(
  //     `Applicant fully verified & activated: ${applicant.applicationNumber}`,
  //   );

  //   // Send welcome email with application number
  //   // await this.mailService.sendStudentRegistrationEmail(...)
  //   return {
  //     message:
  //       'Aadhaar verified successfully. Your account is now active. You can log in using your application number.',
  //     applicationNumber: applicant.applicationNumber,
  //   };
  // }
  // async login(
  //   dto: LoginApplicantDto,
  //   meta: { ipAddress: string; userAgent?: string },
  // ) {
  //   // 1. Verify captcha first — before touching the DB
  //   await this.captchaService.verify(dto.captchaToken, meta.ipAddress);
  //   // 2. Find applicant
  //   const applicant = await this.applicantRepo.findOne({
  //     where: { applicationNumber: dto.applicationNumber },
  //   });
  //   // 3. Generic error to prevent user enumeration
  //   if (!applicant) {
  //     throw new UnauthorizedException(
  //       'Invalid application number or password.',
  //     );
  //   }
  //   // 4. Check account status
  //   if (applicant.status === ApplicantStatus.BLOCKED) {
  //     throw new ForbiddenException(
  //       'Your account has been blocked. Please contact support.',
  //     );
  //   }
  //   if (applicant.status !== ApplicantStatus.ACTIVE) {
  //     throw new ForbiddenException(
  //       'Your account is not yet activated. Please complete OTP verification.',
  //     );
  //   }

  //   // 5. Check lockout
  //   if (applicant.isLocked && applicant.lockedUntil) {
  //     const lockedUntil = new Date(applicant.lockedUntil);
  //     const minutesLeft = Math.ceil(
  //       (lockedUntil.getTime() - Date.now()) / 60000,
  //     );
  //     throw new TooManyRequestsException(
  //       `Account temporarily locked. Try again in ${minutesLeft} minute${minutesLeft !== 1 ? 's' : ''}.`,
  //     );
  //   }

  //   const passwordValid = await applicant.validatePassword(dto.password);
  //   if (!passwordValid) {
  //     await this.recordFailedAttempt(applicant);
  //     const remaining = MAX_LOGIN_ATTEMPTS - applicant.failedLoginAttempts;
  //     throw new UnauthorizedException(
  //       `Invalid application number or password. ${remaining > 0 ? `${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.` : 'Account locked.'}`,
  //     );
  //   }

  //   applicant.failedLoginAttempts = 0;
  //   applicant.lockedUntil = null;
  //   applicant.lastLoginAt = new Date();
  //   await this.applicantRepo.save(applicant);

  //   // 8. Issue JWT token pair
  //   const tokens = await this.tokenService.issueTokenPair(
  //     applicant.id,
  //     applicant.applicationNumber,
  //     meta,
  //   );
  //   this.logger.log(`Applicant logged in: ${applicant.applicationNumber}`);
  //   return {
  //     ...tokens,
  //     applicant: this.sanitizeApplicant(applicant),
  //   };
  // }

  // async refreshTokens(
  //   rawRefreshToken: string,
  //   meta: { ipAddress?: string; userAgent?: string },
  // ) {
  //   return this.tokenService.rotateRefreshToken(rawRefreshToken, meta);
  // }

  // async logout(applicantId: string): Promise<void> {
  //   await this.tokenService.revokeAllForApplicant(applicantId);
  // }

  // async resendOtp(reference: string, type: OtpType, ipAddress: string) {
  //   return this.otpService.sendOtp(reference, type, ipAddress);
  // }
  // private sanitizeApplicant(applicant: Applicant) {
  //   const {
  //     passwordHash,
  //     aadhaarNumber,
  //     failedLoginAttempts,
  //     lockedUntil,
  //     ...safe
  //   } = applicant;
  //   return safe;
  // }
  // private async recordFailedAttempt(applicant: Applicant): Promise<void> {
  //   applicant.failedLoginAttempts += 1;
  //   if (applicant.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
  //     applicant.lockedUntil = new Date(
  //       Date.now() + LOCKOUT_MINUTES * 60 * 1000,
  //     );
  //     applicant.failedLoginAttempts = 0;
  //     this.logger.warn(`Account locked: ${applicant.applicationNumber}`);
  //   }
  //   await this.applicantRepo.save(applicant);
  // }
  // private async findApplicantByMobile(
  //   mobileNumber: string,
  // ): Promise<Applicant> {
  //   const applicant = await this.applicantRepo.findOne({
  //     where: { mobileNumber },
  //   });
  //   if (!applicant)
  //     throw new BadRequestException(
  //       'No registration found for this mobile number.',
  //     );
  //   return applicant;
  // }
  // private async findApplicantByAadhaar(
  //   aadhaarNumber: string,
  // ): Promise<Applicant> {
  //   const applicant = await this.applicantRepo.findOne({
  //     where: { aadhaarNumber },
  //   });
  //   if (!applicant)
  //     throw new BadRequestException(
  //       'No registration found for this Aadhaar number.',
  //     );
  //   return applicant;
  // }
  private async assertUserUnique(
    email: string,
    mobileNumber: string,
  ): Promise<void> {
    const existing = await this.userRepo
      .createQueryBuilder('a')
      .select(['a.email', 'a.mobileNumber'])
      .where('a.email = :email OR a.mobileNumber = :mobileNumber', {
        email,
        mobileNumber,
      })
      .getOne();
    const personalDetailsExistence = await this.personalDetailsRepo
      .createQueryBuilder('a')
      .select(['a.email', 'a.mobileNumber'])
      .where('a.email = :email OR a.mobileNumber = :mobileNumber', {
        email,
        mobileNumber,
      })
      .getOne();
    if (!existing || !personalDetailsExistence) return;
    if (existing.email === email || personalDetailsExistence.email === email) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }
    if (
      existing.mobileNumber === mobileNumber ||
      personalDetailsExistence.mobileNumber === mobileNumber
    ) {
      throw new ConflictException(
        'An account with this mobile number already exists.',
      );
    }
  }

  async assertAadhaarUnique(aadhaarNumber: string): Promise<void> {
    const existing = await this.personalDetailsRepo.findOne({
      where: { aadhaarNumber },
    });

    if (existing) {
      throw new ConflictException(
        'An account with this Aadhaar number already exists.',
      );
    }
  }
}
