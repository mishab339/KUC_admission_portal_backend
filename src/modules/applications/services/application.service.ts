import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { BCRYPT_ROUNDS } from '../../../common/constants/bcrypt.constant';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
import { RegisterApplicantDto } from '../dto/register-applicant.dto';
import { ApplicantPersonalDetails } from '../entities/applicant-personal-detail.entity';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { ApplicationType } from '../enum/application-type.enum';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { ApplicationNumberService } from './application-number.service';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);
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

      const userExists = await queryRunner.manager.exists(User, {
        where: {
          applicationNumber,
        },
      });

      if (userExists) {
        throw new ConflictException(
          `Application number ${applicationNumber} already exists.`,
        );
      }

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
      nextStep: 'Login with Application Number and password',
    };
  }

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
    if (!existing && !personalDetailsExistence) return;
    if (
      existing?.email === email ||
      personalDetailsExistence?.email === email
    ) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }
    if (
      existing?.mobileNumber === mobileNumber ||
      personalDetailsExistence?.mobileNumber === mobileNumber
    ) {
      throw new ConflictException(
        'An account with this mobile number already exists.',
      );
    }
  }

  private async assertAadhaarUnique(aadhaarNumber: string): Promise<void> {
    const existing = await this.personalDetailsRepo.findOne({
      where: { aadhaarNumber },
    });

    if (existing) {
      throw new ConflictException(
        'An account with this Aadhaar number already exists.',
      );
    }
  }

  // async saveDraftState(userId:number,payload:any):Promise<{success:boolean,message:string}>{
  //   const application 
  // }
}
