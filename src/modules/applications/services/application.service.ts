import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BCRYPT_ROUNDS } from '../../../common/constants/bcrypt.constant';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
import { RegisterApplicantDto } from '../dto/register-applicant.dto';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { ApplicationType } from '../enum/application-type.enum';
import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ApplicationNumberService } from './application-number.service';
import { InjectRepository } from '@nestjs/typeorm';

import {
  DocumentDetailDto,
  UploadPhotoSignatureResponseDto,
} from '../dto/document.dto';
import {
  DocumentType,
  FileCategory,
} from '../../files/enums/file-category.enum';
import { FilesService } from '../../files/services/files.service';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from '../entities/applicant-document.entity';
import { EligibleOption } from '../interfaces/eligible-option.interface';
import { SaveApplicantOptionsDto } from '../dto/save-opton.dto';
import { ApplicantOption } from '../entities/applicant-options.entity';
import { ApplicantService } from '../../applicant/applicant.service';
import { UsersService } from '../../users/users.service';
import { RegisterDto } from '../../auth/dto/register.dto';
import { CreateApplicationDto } from '../dto/create-application.dto';
import { SubmitApplicantProfileDto } from '../../applicant/dto/submit-profile.dto';
import { ReservationService } from '../../reservation/reservation.service';
import { AcademicService } from '../../academics/services/academic.service';
import { dot } from 'node:test/reporters';
import { InitializeAcademicDto } from '../../academics/dto/initialize-academic.dto';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '../../applicant/entities/applicant.entity';
import { State } from '../../location/entities/state.entity';
import { CreateApplicantReservationDto } from '../../reservation/dto/create-reservation.dto';
import { UploadUgApplicantAcademicDto } from '../../academics/dto/upload-academic.dto';
import { DocumentService } from '../../documents/documents.service';
// import { StudentAcademicUploadDto } from '../../rules/dto/academic-upload.dto';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);
  constructor(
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

    const userExist = await entityManager.exists(Application, {
      where: { userId: dto.userId },
    });

    if (userExist) {
      throw new ConflictException('Application already exist for this user');
    }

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

  async register(
    dto: RegisterApplicantDto,
  ): Promise<{ message: string; nextStep: string }> {
    // 1. Validate passwords match
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException(
        'Password and confirm password do not match.',
      );
    }

    let applicationNumber: string;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      applicationNumber = await this.appNumberService.generate(
        queryRunner.manager,
      );

      const user = await this.userService.create(
        {
          name: dto.fullName,
          email: dto.email,
          applicationNumber,
          mobileNumber: dto.mobileNumber,
          password: dto.password,
          role: UserRole.APPLICANT,
        },
        queryRunner.manager,
      );

      const application = await this.create(
        {
          userId: user.id,
          applicationType: ApplicationType.UG,
          applicationNumber,
          status: ApplicationStatus.DRAFT,
          currentStep: ApplicationSteps.STEP_1_PERSONAL,
          feeCategory: dto.feeCategory,
        },
        queryRunner.manager,
      );

      const applicant = await this.applicantService.create(
        {
          applicationId: application.id,
          fullName: dto.fullName,
          dateOfBirth: dto.dateOfBirth,
          gender: dto.gender,
          email: dto.email,
          mobileNumber: dto.mobileNumber,
          aadhaarNumber: dto.aadhaarNumber,
        },
        queryRunner.manager,
      );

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

  async getApplicationByUserId(userId: string): Promise<Application> {
    
    if (!userId) {
      throw new BadRequestException('User ID must be provided');
    }

    const application = await this.applicationRepo.findOne({
      where: { userId },
      relations: { applicantProfile: true },
    });

    if (!application) {
      throw new NotFoundException(
        `Application Number ${application} Not Found`,
      );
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
      await this.reservationService.create(
        applicationId,
        dto,
        queryRunner.manager,
      );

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
    const academic = await this.academicService.initializeAcademic(
      applicationId,
      dto,
    );

    if (!academic) {
      throw new InternalServerErrorException('Failed to initialize academic');
    }

    return academic;
  }

  async submitUgAcademic(
    applicationId: string,
    dto: UploadUgApplicantAcademicDto,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const academic = await this.academicService.submitUgAcademic(
        applicationId,
        dto,
      );

      await queryRunner.commitTransaction();
      return academic;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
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
      await this.findApplicationById(applicationId);
      console.log(files)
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

  async saveApplicantOptions(
    applicationId: string,
    dto: SaveApplicantOptionsDto,
  ): Promise<ApplicantOption[]> {
    const { options } = dto;

    // 1. Double-check option limit constraint
    if (options.length > 20) {
      throw new BadRequestException('You cannot select more than 20 options.');
    }

    const courseId = options.map((opt) => opt.collegeCourseId);
    if (new Set(courseId).size !== courseId.length) {
      throw new BadRequestException(
        'Duplicate college courses cannot be selected.',
      );
    }

    const priorities = options.map((opt) => opt.priorityNumber);
    if (new Set(priorities).size !== priorities.length) {
      throw new BadRequestException(
        'Each option must have a unique priority number.',
      );
    }

    return await this.dataSource.transaction(async (entityManager) => {
      await entityManager.delete(ApplicantOption, { applicationId });

      const newOptionEntries = options.map((opt) =>
        entityManager.create(ApplicantOption, {
          applicationId,
          collegeCourseId: opt.collegeCourseId,
          priorityNumber: opt.priorityNumber,
          isActive: true,
        }),
      );

      return await entityManager.save(ApplicantOption, newOptionEntries);
    });
  }

  /**
   * Retrieves active options ordered by priority
   */
  async getApplicantOptions(applicationId: string): Promise<ApplicantOption[]> {
    return await this.dataSource.getRepository(ApplicantOption).find({
      where: { applicationId, isActive: true },
      order: { priorityNumber: 'ASC' },
      relations: [
        'collegeCourse',
        'collegeCourse.college',
        'collegeCourse.course',
      ],
    });
  }

  //===============================================================
  //                  PRIVATE HELPER METHODS
  //===============================================================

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

    application.currentStep = applicationStep;

    await entityManager.save(application);

    return { success: true };
  }
}
