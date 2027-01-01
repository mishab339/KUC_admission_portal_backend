import { registrationCategory } from './submission.service';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  selectedApplicationCriteria,
  lockDraft,
  lockDraftWithWindow,
  requireApplicationWindow,
  requireWindow,
} from './application-state';
import { validateSayResult } from '@/modules/academics/services/say-examination';
import { FeeCategory } from '../enum/fee-category.enum';
import { MailServices } from '@/modules/mail/mail.service';
import { randomBytes, createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { RegisterApplicantDto } from '@/modules/applications/dto/register-applicant.dto';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicationSteps } from '@/modules/applications/enum/application-steps.enum';
import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ApplicationNumberService } from '@/modules/applications/services/application-number.service';
import { InjectRepository } from '@nestjs/typeorm';

import {
  DocumentDetailDto,
  UploadPhotoSignatureResponseDto,
} from '@/modules/applications/dto/document.dto';
import {
  DocumentType,
  FileCategory,
} from '@/modules/files/enums/file-category.enum';
import { FilesService } from '@/modules/files/services/files.service';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from '@/modules/applications/entities/applicant-document.entity';
import { EligibleOption } from '@/modules/applications/interfaces/eligible-option.interface';
// import { ApplicantOption } from '@/modules/applications/entities/applicant-options.entity';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { UsersService } from '@/modules/users/users.service';
import { CreateApplicationDto } from '@/modules/applications/dto/create-application.dto';
import { SubmitApplicantProfileDto } from '@/modules/applicant/dto/submit-profile.dto';
import { ReservationService } from '@/modules/reservation/services/reservation.service';
import { AcademicService } from '@/modules/academics/services/academic.service';
import { InitializeAcademicDto } from '@/modules/academics/dto/initialize-academic.dto';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '@/modules/applicant/entities/applicant-profile.entity';
import { State } from '@/modules/location/entities/state.entity';
import { CreateApplicantReservationDto } from '@/modules/reservation/dto/create-reservation.dto';
import { UploadUgApplicantAcademicDto } from '@/modules/academics/dto/upload-academic.dto';
import { DocumentService } from '@/modules/documents/documents.service';
// import { StudentAcademicUploadDto } from '@/modules/rules/dto/academic-upload.dto';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);
  constructor(
    private readonly verificationMail: MailServices,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,

    private readonly dataSource: DataSource,
    private readonly appNumberService: ApplicationNumberService,
    private readonly fileService: FilesService,
    private readonly applicantService: ApplicantService,
    private readonly userService: UsersService,
    private readonly reservationService: ReservationService,
    private readonly academicService: AcademicService,
    private readonly documentService: DocumentService,
  ) {}

  async create(
    dto: CreateApplicationDto,
    manager?: EntityManager,
  ): Promise<Application> {
    const entityManager = manager ?? this.dataSource.manager;

    const applicationNumberExist = await entityManager.exists(Application, {
      where: { applicationNumber: dto.applicationNumber },
    });

    if (applicationNumberExist) {
      throw new ConflictException('Application number already exist');
    }

    const application = await entityManager.create(Application, dto);

    return await entityManager.save(application);
  }

  async findApplicationById(id: string): Promise<Application> {
    const application = await this.applicationRepo.findOne({ where: { id } });

    if (!application) {
      throw new NotFoundException('Application with Id Not Found');
    }

    return application;
  }

  private async createApplicationDraft(
    manager: EntityManager,
    userId: string,
    status: ApplicationStatus,
  ) {
    return this.create(
      {
        userId,
        applicationNumber: await this.appNumberService.generate(manager),
        applicationType: ApplicationType.UG,
        currentStep: ApplicationSteps.STEP_1_PERSONAL,
        status,
        feeCategory: FeeCategory.GENERAL,
      },
      manager,
    );
  }

  private async verifyExistingApplicant(
    manager: EntityManager,
    user: User,
    password: string,
  ) {
    if (user.role !== UserRole.APPLICANT || user.deletedAt || user.isLocked()) {
      throw new ForbiddenException(
        'This account cannot register another application',
      );
    }
    if (user.status !== UserStatus.ACTIVE || !user.isEmailVerified) {
      throw new ForbiddenException(
        'An active, verified applicant account is required',
      );
    }

    const passwordMatches = await user.validatePassword(password);
    if (passwordMatches) user.resetLoginAttempts();
    else user.incrementLoginAttempt();

    await manager.update(User, user.id, {
      loginAttempts: user.loginAttempts,
      lockedUntil: user.lockedUntil,
    });
    return passwordMatches;
  }

  async register(dto: RegisterApplicantDto, managementOnly = false) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException(
        'Password and confirm password do not match.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const status = managementOnly
      ? ApplicationStatus.MANAGEMENT_DRAFT
      : ApplicationStatus.DRAFT;
    const registration = await this.dataSource.transaction(async (manager) => {
      await requireApplicationWindow(manager, status);
      let user = await manager.findOne(User, {
        where: { email },
        lock: { mode: 'pessimistic_write' },
      });
      let verificationCode: string | undefined;
      if (user) {
        const verified = await this.verifyExistingApplicant(
          manager,
          user,
          dto.password,
        );
        // Commit the failed attempt without creating a draft.
        if (!verified) return null;
      } else {
        verificationCode = randomBytes(32).toString('hex');
        user = await this.userService.create(
          {
            name: dto.fullName,
            email,
            mobileNumber: dto.mobileNumber,
            password: dto.password,
            role: UserRole.APPLICANT,
            emailVerificationToken: createHash('sha256')
              .update(verificationCode)
              .digest('hex'),
            emailVerificationExpires: new Date(Date.now() + 86400000),
          },
          manager,
        );
      }

      const application = await this.createApplicationDraft(
        manager,
        user.id,
        status,
      );
      await this.applicantService.create(
        {
          applicationId: application.id,
          fullName: dto.fullName,
          dateOfBirth: dto.dateOfBirth,
          gender: dto.gender,
          email: user.email,
          mobileNumber: dto.mobileNumber,
          aadhaarNumber: dto.aadhaarNumber,
        },
        manager,
      );
      return {
        applicationNumber: application.applicationNumber,
        verificationCode,
      };
    });

    if (!registration) {
      throw new UnauthorizedException(
        'Incorrect account password. Use Forgot Password to reset it.',
      );
    }
    const { applicationNumber, verificationCode } = registration;
    const verificationSent = verificationCode
      ? await this.verificationMail.sendVerificationCode(
          email,
          verificationCode,
        )
      : false;
    let nextStep =
      'Sign in with your new application number and existing password';
    if (verificationCode) {
      nextStep = verificationSent
        ? 'Verify your email before signing in'
        : 'Request a new verification email';
    }
    return {
      applicationNumber,
      verificationRequired: !!verificationCode,
      verificationSent,
      message:
        'Registration successful. Your application number is ' +
        applicationNumber,
      nextStep,
    };
  }

  async listMyApplications(userId: string) {
    if (!userId) throw new ForbiddenException();
    return await this.applicationRepo.find({
      where: { userId, applicationType: ApplicationType.UG },
      select: {
        id: true,
        applicationNumber: true,
        status: true,
        currentStep: true,
        isApplicationFeePaid: true,
        createdAt: true,
      },
      order: { createdAt: 'ASC', applicationNumber: 'ASC' },
    });
  }

  createAdditionalApplication(userId: string) {
    if (!userId) throw new ForbiddenException();
    return this.dataSource.transaction(async (manager) => {
      await requireWindow(manager);
      const original = await manager.findOne(Application, {
        where: { userId, applicationType: ApplicationType.UG },
        order: { createdAt: 'ASC', applicationNumber: 'ASC' },
        relations: { applicantProfile: true },
      });
      const profile = original?.applicantProfile;
      if (!profile)
        throw new NotFoundException('Original applicant profile not found');

      const application = await this.createApplicationDraft(
        manager,
        userId,
        ApplicationStatus.DRAFT,
      );

      // Reuse registration details only. Each application has its own profile and payment.
      await manager.save(
        ApplicantProfile,
        manager.create(ApplicantProfile, {
          applicationId: application.id,
          fullName: profile.fullName,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          email: profile.email,
          mobileNumber: profile.mobileNumber,
          aadhaarNumber: profile.aadhaarNumber,
          submissionStatus: SubmissionStatus.PENDING,
        }),
      );
      return {
        id: application.id,
        applicationNumber: application.applicationNumber,
      };
    });
  }

  async getApplicationByUserId(
    userId: string,
    applicationId?: string,
  ): Promise<Application> {
    const where = await selectedApplicationCriteria(
      this.dataSource.manager,
      userId,
      applicationId,
    );
    const application = await this.applicationRepo.findOne({
      where,
      relations: { applicantProfile: true },
    });

    if (!application) {
      throw new NotFoundException(`Application not found for user ${userId}`);
    }

    return application;
  }

  async submitApplicantProfile(
    applicationId: string,
    dto: SubmitApplicantProfileDto,
  ): Promise<ApplicantProfile> {
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await lockDraft(queryRunner.manager, applicationId);
      const profile = await this.applicantService.submit(
        applicationId,
        dto,
        queryRunner.manager,
      );

      await this.updateCurrentApplicationStep(
        applicationId,
        ApplicationSteps.STEP_2_RESERVATION,
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      return profile;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
    /**
     * Hook point: dispatch events after submission
     * e.g. this.eventEmitter.emit('personal-details.submitted', { applicationId });
     * or send a confirmation email via MailService
     */
  }

  async submitReservation(
    applicationId: string,
    dto: CreateApplicantReservationDto,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const draft = await lockDraft(queryRunner.manager, applicationId);
      await this.reservationService.create(
        applicationId,
        dto,
        queryRunner.manager,
      );

      const claim = await queryRunner.manager.findOneOrFail(
        ApplicantReservation,
        {
          where: { applicationId },
          relations: { category: true },
        },
      );
      if (!claim.category?.isActive)
        throw new BadRequestException('Inactive reservation category');
      const feeCategory = registrationCategory(claim);
      if (draft.isApplicationFeePaid && draft.feeCategory !== feeCategory)
        throw new ConflictException('Payment category requires reconciliation');
      await queryRunner.manager.update(Application, applicationId, {
        feeCategory,
      });
      await this.updateCurrentApplicationStep(
        applicationId,
        ApplicationSteps.STEP_5_ACADEMIC,
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async initializeAcademic(applicationId: string, dto: InitializeAcademicDto) {
    return this.dataSource.transaction(async (manager) => {
      await lockDraft(manager, applicationId);
      return this.academicService.initializeAcademic(
        applicationId,
        dto,
        manager,
      );
    });
  }

  async submitUgAcademic(
    applicationId: string,
    dto: UploadUgApplicantAcademicDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const { window } = await lockDraftWithWindow(manager, applicationId);
      validateSayResult(dto, window);
      return this.academicService.submitUgAcademic(applicationId, dto, manager);
    });
  }

  async uploadPhotoAndSignature(
    applicationId: string,
    files?: {
      photo?: Express.Multer.File[];
      signature?: Express.Multer.File[];
    },
  ): Promise<UploadPhotoSignatureResponseDto> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Validate Application existence
      await lockDraft(queryRunner.manager, applicationId);
      const document = await this.documentService.uploadPhotoAndSignature(
        applicationId,
        files,
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();

      return document;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async updateCurrentApplicationStep(
    applicationId: string,
    applicationStep: ApplicationSteps,
    manager?: EntityManager,
  ): Promise<{ success: true }> {
    const entityManager =
      manager?.getRepository(Application) ?? this.applicationRepo;

    const application = await entityManager.findOne({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundException('Application not found.');
    }

    application.currentStep = Math.max(
      application.currentStep,
      applicationStep,
    );

    await entityManager.save(application);

    return { success: true };
  }
}
