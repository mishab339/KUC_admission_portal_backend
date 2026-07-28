import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BCRYPT_ROUNDS } from '../../../common/constants/bcrypt.constant';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
import { RegisterApplicantDto } from '../dto/register-applicant.dto';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '../entities/applicant-personal-detail.entity';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { ApplicationType } from '../enum/application-type.enum';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { ApplicationNumberService } from './application-number.service';
import { InjectRepository } from '@nestjs/typeorm';
import { SaveDraftDto } from '../dto/applicate-save-draft.dto';
import { StateEntity } from '../../master/entities/states.entity';
import { DistrictEntity } from '../../master/entities/district.entity';
import { SubmitPersonalDetailsDto } from '../dto/Personal-detail.dto';
// import { SubmitReservationDto } from '../dto/submit-reservation.dto';
import { ApplicantReservation } from '../entities/applicant-reservation.entity';
import { SubmitMiscAndWeightageDto } from '../dto/submit-misc-and-weightage.dto';
import {
  ApplicantWeightage,
  WeightageType,
} from '../entities/applicant-weightate.entity';
import { ApplicantMiscDetails } from '../entities/applicant-misc.entity';
import {
  AcademicLevel,
  ApplicantAcademicSummary,
  ExamType,
  MarkGradeType,
} from '../entities/applicant-academic-summery.entity';
import { BoardStreamMapping } from '../../master/entities/board-stream-mapping.entity';
import { BoardsStreamSubjectMapping } from '../../master/entities/board-stream-subject-mapping.entity';
import { BoardStreamSectionConfig } from '../../master/entities/board-stream-section-config.entity';
import { ApplicantSubjectMark } from '../entities/applicant-subject-mark.entity';
import { UploadUgApplicantAcademicDto } from '../dto/subject-mark.dto';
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
import { CreateApplicantReservationDto } from '../dto/submit-reservation.dto';
import { SaveApplicantOptionsDto } from '../dto/save-opton.dto';
import { ApplicantOption } from '../entities/applicant-options.entity';
// import { StudentAcademicUploadDto } from '../../rules/dto/academic-upload.dto';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);
  constructor(
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ApplicantProfile)
    private readonly personalDetailsRepo: Repository<ApplicantProfile>,
    @InjectRepository(StateEntity)
    private readonly stateRepo: Repository<StateEntity>,
    @InjectRepository(DistrictEntity)
    private readonly districtRepo: Repository<DistrictEntity>,
    @InjectRepository(ApplicantAcademicSummary)
    private readonly academicSummeryRepo: Repository<ApplicantAcademicSummary>,
    @InjectRepository(BoardStreamMapping)
    private readonly boardStreamMapping: Repository<BoardStreamMapping>,
    @InjectRepository(BoardsStreamSubjectMapping)
    private readonly boardStreamSubjectMapping: Repository<BoardsStreamSubjectMapping>,
    @InjectRepository(BoardStreamSectionConfig)
    private readonly sectionConfigRepo: Repository<BoardStreamSectionConfig>,
    @InjectRepository(ApplicantReservation)
    private readonly reservationRepo: Repository<ApplicantReservation>,

    private readonly dataSource: DataSource,
    // private readonly otpService: OtpService,
    // private readonly tokenService: TokenService,
    // private readonly captchaService: CaptchaService,
    private readonly appNumberService: ApplicationNumberService,
    private readonly fileService: FilesService,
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

      const personalDetails = queryRunner.manager.create(ApplicantProfile, {
        applicationId: application.id,
        fullName: registerDto.fullName,
        dateOfBirth: registerDto.dateOfBirth,
        email: registerDto.email,
        gender: registerDto.gender,
        mobileNumber: registerDto.mobileNumber,
        aadhaarNumber: registerDto.aadhaarNumber,
      });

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

  async getApplicationByUserId(userId: string): Promise<Application> {
    const application = await this.applicationRepo.findOne({
      where: { userId },
      relations: { personalDetails: true },
    });
    if (!application) {
      throw new NotFoundException(
        `Application Number ${application} Not Found`,
      );
    }
    return application;
  }

  private async assertUserUnique(
    email: string,
    mobileNumber: string,
  ): Promise<void> {
    // const existing = await this.userRepo
    //   .createQueryBuilder('a')
    //   .select(['a.email', 'a.mobileNumber'])
    //   .where('a.email = :email OR a.mobileNumber = :mobileNumber', {
    //     email,
    //     mobileNumber,
    //   })
    //   .getOne();

    const existingUser = await this.userRepo.findOne({
      select: { email: true, mobileNumber: true },
      where: [{ email }, { mobileNumber }],
    });

    const existingApplicant = await this.personalDetailsRepo.findOne({
      select: { email: true, mobileNumber: true },
      where: [{ email }, { mobileNumber }],
    });
    // const personalDetailsExistence = await this.personalDetailsRepo
    //   .createQueryBuilder('a')
    //   .select(['a.email', 'a.mobileNumber'])
    //   .where('a.email = :email OR a.mobileNumber = :mobileNumber', {
    //     email,
    //     mobileNumber,
    //   })
    //   .getOne();
    if (!existingUser && !existingApplicant) return;
    if (existingUser?.email === email || existingApplicant?.email === email) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }
    if (
      existingUser?.mobileNumber === mobileNumber ||
      existingApplicant?.mobileNumber === mobileNumber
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

  async getPersonalDetailsByApplicationId(
    applicationId: string,
  ): Promise<ApplicantProfile> {
    const detail = await this.personalDetailsRepo.findOne({
      where: { applicationId },
      relations: ['district', 'state'],
    });

    if (!detail) {
      throw new NotFoundException(
        'Personal details record not found. Please contact support.',
      );
    }
    return detail;
  }

  async saveDraft(
    userId: string,
    dto: SaveDraftDto,
  ): Promise<ApplicantProfile> {
    const application = await this.applicationRepo.findOne({
      where: { userId },
      select: { id: true },
    });

    if (!application) {
      throw new NotFoundException('application is not found');
    }
    const detail = await this.getEditableRecord(application.id);

    await this.validateLocationRefs(dto);
    const updatePayload: Partial<ApplicantProfile> = {
      ...dto,
      dateOfBirth: dto.dateOfBirth
        ? new Date(dto.dateOfBirth)
        : detail.dateOfBirth,
      submissionStatus: SubmissionStatus.DRAFT,
      lastSavedAt: new Date(),
    };

    Object.assign(detail, updatePayload);
    const saved = await this.personalDetailsRepo.save(detail);
    this.logger.log(`Draft saved for application ${application.id}`);

    return saved;
  }

  async submitPersonalDetails(
    userId: string,
    dto: SubmitPersonalDetailsDto,
  ): Promise<ApplicantProfile> {
    const application = await this.applicationRepo.findOne({
      where: { userId },
      select: { id: true },
    });
    if (!application) {
      throw new NotFoundException('application not found');
    }
    const detail = await this.getEditableRecord(application.id);

    await this.validateLocationRefs(dto);

    // Merge all fields
    Object.assign(detail, {
      ...dto,
      dateOfBirth: new Date(dto.dateOfBirth),
      submissionStatus: SubmissionStatus.SUBMITTED,
      submittedAt: new Date(),
      lastSavedAt: new Date(),
      completionPercentage: 100,
    });
    const submitted = await this.personalDetailsRepo.save(detail);
    this.logger.log(
      `Personal details submitted for application ${application.id}`,
    );

    /**
     * Hook point: dispatch events after submission
     * e.g. this.eventEmitter.emit('personal-details.submitted', { applicationId });
     * or send a confirmation email via MailService
     */

    return submitted;
  }

  // async submitReservation(
  //   userId: string,
  //   dto: SubmitReservationDto,
  // ): Promise<ApplicantReservation> {
  //   return await this.dataSource.transaction(
  //     async (transactionalEntityManager) => {
  //       // 1. Verify the application belongs to this logged-in applicant user
  //       const application = await transactionalEntityManager.findOne(
  //         Application,
  //         {
  //           where: { userId },
  //         },
  //       );

  //       if (!application) {
  //         throw new NotFoundException(
  //           'Active application session not found for this account.',
  //         );
  //       }

  //       // 2. Validate Master Data Alignment (E.g., dynamic verification that the caste belongs to the category)
  //       const casteCheck = await transactionalEntityManager
  //         .getRepository('castes')
  //         .findOne({
  //           where: {
  //             id: dto.casteId,
  //             categoryId: dto.categoryId,
  //             isActive: true,
  //           },
  //         });

  //       if (!casteCheck) {
  //         throw new BadRequestException(
  //           'Selected caste configuration is invalid for the chosen category.',
  //         );
  //       }

  //       // 3. Perform Upsert operation on Reservation Record
  //       const reservationRepo =
  //         transactionalEntityManager.getRepository(ApplicantReservation);

  //       let reservation = await reservationRepo.findOne({
  //         where: { applicationId: application.id },
  //       });

  //       if (!reservation) {
  //         // Create new row structure if it's the first time saving this step
  //         reservation = reservationRepo.create({
  //           applicationId: application.id,
  //         });
  //       }

  //       // Merge incoming structural form data
  //       transactionalEntityManager.merge(
  //         ApplicantReservation,
  //         reservation,
  //         dto,
  //       );

  //       return await reservationRepo.save(reservation);
  //     },
  //   );
  // }

  /**
   * Save or Update (Upsert) Applicant Profile
   */
  async saveReservation(
    applicationId: string,
    dto: CreateApplicantReservationDto,
  ): Promise<ApplicantReservation> {
    // 1. Ensure the parent Application exists
    const applicationExists = await this.applicationRepo.existsBy({
      id: applicationId,
    });

    if (!applicationExists) {
      throw new NotFoundException(
        `Application with ID "${applicationId}" not found`,
      );
    }

    // 2. Check if profile record already exists for this application
    let reservation = await this.reservationRepo.findOneBy({
      applicationId: applicationId,
    });

    if (reservation) {
      // Update existing record
      Object.assign(reservation, dto);
    } else {
      // Create new record
      reservation = this.reservationRepo.create(dto);
    }

    // 3. Persist and return
    return await this.reservationRepo.save(reservation);
  }

  /**
   * Fetch Applicant Profile by Application ID
   */
  async getProfileByApplicationId(
    applicationId: string,
  ): Promise<ApplicantReservation> {
    const profile = await this.reservationRepo.findOne({
      where: { applicationId },
      relations: ['religion', 'category', 'caste'],
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile for Application ID "${applicationId}" not found`,
      );
    }

    return profile;
  }

  // async submitMiscAndWeightage(userId: string, dto: SubmitMiscAndWeightageDto) {
  //   return await this.dataSource.transaction(async (manager) => {
  //     // 1. Resolve Application ID via the authorized User account context
  //     const application = await manager.findOne(Application, {
  //       where: { userId },
  //     });

  //     if (!application) {
  //       throw new NotFoundException(
  //         'Active application session not found for this account.',
  //       );
  //     }

  //     const appId = application.id;

  //     // 2. Handle Weightage Record (Upsert Pattern)
  //     // Inside your ApplicationMiscService transaction block:
  //     const weightageRepo = manager.getRepository(ApplicantWeightage);

  //     // 1. Wipe out old selections for this application step
  //     await weightageRepo.delete({ applicationId: appId });

  //     // 2. Build the new array from the selection box values
  //     if (dto.weightages && dto.weightages.length > 0) {
  //       const weightageEntities = dto.weightages.map((item) =>
  //         weightageRepo.create({
  //           applicationId: appId,
  //           weightageType: item.weightageType,
  //           certificateNo:
  //             item.weightageType === WeightageType.NONE
  //               ? null
  //               : item.certificateNo,
  //         }),
  //       );

  //       await weightageRepo.save(weightageEntities);
  //     } else {
  //       // Fallback to NONE if they uncheck everything
  //       const defaultWeightage = weightageRepo.create({
  //         applicationId: appId,
  //         weightageType: WeightageType.NONE,
  //       });
  //       await weightageRepo.save(defaultWeightage);
  //     }
  //     const weightage = weightageRepo.findOne({
  //       where: { applicationId: appId },
  //     });
  //     // 3. Handle Miscellaneous Details Record (Upsert Pattern)
  //     const miscRepo = manager.getRepository(ApplicantMiscDetails);
  //     let miscDetails = await miscRepo.findOne({
  //       where: { applicationId: appId },
  //     });

  //     if (!miscDetails) {
  //       miscDetails = miscRepo.create({ applicationId: appId });
  //     }

  //     manager.merge(ApplicantMiscDetails, miscDetails, {
  //       nomineeTypeId: dto.nomineeTypeId || null,
  //       prefPrivate: dto.prefPrivate,
  //       regularDegreeCompleted: dto.regularDegreeCompleted,
  //       age: dto.age || null,
  //       isSportsQuota: dto.isSportsQuota,
  //       sportsLevel: dto.isSportsQuota ? dto.sportsLevel : null,
  //       sportsItem: dto.isSportsQuota ? dto.sportsItem : null,
  //     });
  //     await miscRepo.save(miscDetails);

  //     return { weightage, miscDetails };
  //   });
  // }

  //============================================================
  //============== ACADEMIC SECTION OPEN========================
  //============================================================
  // Service Action fragment:
  async initializeAcademicSummary(userId: string, registerNumber: string) {
    const application = await this.getApplicationByUserId(userId);

    let summary = await this.academicSummeryRepo.findOneBy({
      applicationId: application.id,
      registerNumber,
    });

    if (!summary) {
      summary = this.academicSummeryRepo.create({
        applicationId: application.id,
        registerNumber,
        // levelType: AcademicLevel.HIGHER_SECONDARY, // defaults or parameters
        // typeOfExamination: ExamType.REGULAR,
        // markOrGrade: MarkGradeType.MARK,
      });
      await this.academicSummeryRepo.save(summary);
    }
    return summary;
  }

  // Service Action fragment:
  async updateDetailsAndFetchSubjects(
    summaryId: number,
    boardStreamId: number,
  ) {
    // 1. Link the structural Board/Stream map to the summary record
    await this.academicSummeryRepo.update(summaryId, { boardStreamId });

    const sectionConfig = await this.sectionConfigRepo.findOne({
      where: { boardStreamId },
    });
    // 2. Fetch the corresponding subjects mapped in your Master Seed config
    const subjects = await this.boardStreamSubjectMapping.find({
      where: { sectionConfigId: sectionConfig?.id },
      relations: ['subject'],
    });

    // 3. Return the mapped system subjects to populate the grid UI dynamically
    return subjects.map((s) => ({
      mappingId: s.id,
      subjectName: s.subject.subjectName,
      maxMarks: s.totalMark,
    }));
  }

  // GET /academic/stream-mappings/:boardStreamId/subjects
  async getSubjectsByMapping(sectionConfigId: number) {
    return await this.boardStreamSubjectMapping.find({
      where: { sectionConfigId },
      relations: ['subject'], // Brings in subject_master details
    });
  }

  // GET /academic/boards/:boardId/streams
  async getStreamsByBoard(boardId: number) {
    return await this.boardStreamMapping.find({
      where: { boardId },
      relations: ['stream'], // Brings in stream_master details
      select: {
        id: true, // This is the board_stream_id UUID!
        stream: { id: true, streamName: true },
      },
    });
  }

  // GET /academic/stream-configurations/:boardStreamId/setup
  async getStreamLayoutConfiguration(boardStreamId: number) {
    const sections = await this.sectionConfigRepo.find({
      where: { boardStreamId },
      relations: ['subjectMappings', 'subjectMappings.subject'],
      order: { displayOrder: 'ASC' },
    });

    return sections.map((section) => ({
      sectionKey: section.sectionKey,
      sectionName: section.sectionName,
      validation: {
        minSubject: section.minSubject,
        maxSubject: section.maxSubject,
      },
      // The mappings are now children of the exact section config row they belong to!
      subjects: section.subjectMappings.map((map) => ({
        mappingId: map.id,
        subjectName: map.subject.subjectName,
        totalMark: map.totalMark,
        isFixedSubject: !map.isOptional,
      })),
    }));
  }

  async uploadUg12thMarks(
    applicationId: string,
    dto: UploadUgApplicantAcademicDto,
  ) {
    return await this.dataSource.transaction(async (manager) => {
      // 1. Calculate aggregated totals
      let totalMaxMarks = 0;
      let totalObtainedMarks = 0;

      dto.subjectMarks.forEach((mark) => {
        totalMaxMarks += mark.maxMarks;
        totalObtainedMarks += mark.obtainedMarks + (mark.graceMark || 0);
      });

      const percentage =
        totalMaxMarks > 0
          ? parseFloat(((totalObtainedMarks / totalMaxMarks) * 100).toFixed(2))
          : 0;

      // 2. Remove existing 12TH summary (if updating marks)
      await manager.delete(ApplicantAcademicSummary, {
        applicationId: dto.applicationId,
        levelType: AcademicLevel.HIGHER_SECONDARY,
      });

      // 3. Create 12th Academic Summary
      const summaryEntity = manager.create(ApplicantAcademicSummary, {
        applicationId: dto.applicationId,
        levelType: AcademicLevel.HIGHER_SECONDARY, // Hardcoded for UG
        typeOfExamination: dto.typeOfExamination,
        registerNumber: dto.registerNumber,
        passingMonthYear: dto.passingMonthYear,
        boardStreamId: Number(dto.boardStreamId),
        numberOfAppearance: dto.numberOfAppearance,
        markOrGrade: dto.markOrGrade,
        isArabic: dto.isArabic ?? false,
        totalMaxMarks,
        totalObtainedMarks,
        percentage,
      });

      const savedSummary = await manager.save(
        ApplicantAcademicSummary,
        summaryEntity,
      );

      // 4. Save Subject Marks
      const markEntities = dto.subjectMarks.map((markDto) =>
        manager.create(ApplicantSubjectMark, {
          academicSummaryId: savedSummary.id,
          boardStreamSubjectMappingId: markDto.boardStreamSubjectMappingId,
          maxMarks: markDto.maxMarks,
          obtainedMarks: markDto.obtainedMarks,
          grade: markDto.grade,
          graceMark: markDto.graceMark || 0,
        }),
      );

      await manager.save(ApplicantSubjectMark, markEntities);

      return savedSummary;
    });
  }
  // async saveAcademicRecord(
  //   applicationId: string,
  //   dto: UploadUgApplicantAcademicDto,
  // ) {
  //   return await this.dataSource.transaction(async (manager) => {
  //     const summaryRepo = manager.getRepository(ApplicantAcademicSummary);
  //     const marksRepo = manager.getRepository(ApplicantSubjectMark);

  //     // 1. Upsert the master summary block
  //     let summary = await summaryRepo.findOne({ where: { applicationId } });
  //     if (!summary) {
  //       summary = summaryRepo.create({ applicationId });
  //     }

  //     summary.registerNumber = dto.registerNumber;
  //     summary.boardStreamId = dto.boardStreamId;

  //     // Calculate total scores dynamically
  //     summary.totalObtainedMarks = dto.marks.reduce(
  //       (acc, curr) => acc + curr.obtainedMarks,
  //       0,
  //     );
  // You can fetch max marks from bssmRepo to compute percentages here...

  //     const savedSummary = await summaryRepo.save(summary);

  //     // 2. Clear old subject rows to prevent stray data collisions
  //     await marksRepo.delete({ academicSummaryId: savedSummary.id });

  //     // 3. Save new score sheets cleanly
  //     const markEntities = dto.marks.map((m) =>
  //       marksRepo.create({
  //         academicSummaryId: savedSummary.id,
  //         boardStreamSubjectMappingId: m.boardStreamSubjectMappingId,
  //         obtainedMarks: m.obtainedMarks,
  //         maxMarks: 100.0, // Look this up from Master Mapping safely in production
  //         grade: m.grade,
  //       }),
  //     );

  //     await marksRepo.save(markEntities);
  //     return savedSummary;
  //   });
  // }
  //============================================================
  //============== ACADEMIC SECTION CLOSE========================
  //============================================================

  async uploadPhotoAndSignature(
    applicationId: string,
    files?: {
      photo?: Express.Multer.File[];
      signature?: Express.Multer.File[];
    },
  ): Promise<UploadPhotoSignatureResponseDto> {
    const photoFile = files?.photo?.[0];
    const signatureFile = files?.signature?.[0];

    if (!photoFile || !signatureFile) {
      throw new BadRequestException(
        'Both photo and signature files are required.',
      );
    }

    this.validateImageFile(photoFile, 'Photo');
    this.validateImageFile(signatureFile, 'Signature');

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Validate Application existence
      const application = await queryRunner.manager.findOne(Application, {
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException(
          `Application with ID ${applicationId} not found.`,
        );
      }

      // 2. Process Photo
      const photoDoc = await this.saveOrUpdateApplicantDocument(
        queryRunner,
        applicationId,
        photoFile,
        FileCategory.APPLICANT,
        DocumentType.PHOTO, // Make sure PHOTO exists in your DocumentType enum
      );

      // 3. Process Signature
      const signatureDoc = await this.saveOrUpdateApplicantDocument(
        queryRunner,
        applicationId,
        signatureFile,
        FileCategory.APPLICANT,
        DocumentType.SIGNATURE, // Make sure SIGNATURE exists in your DocumentType enum
      );

      await queryRunner.commitTransaction();

      return {
        applicationId,
        message: 'Photo and signature uploaded successfully',
        photo: this.mapToDetailDto(photoDoc),
        signature: this.mapToDetailDto(signatureDoc),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async saveOrUpdateApplicantDocument(
    queryRunner: any,
    applicationId: string,
    file: Express.Multer.File,
    fileCategory: FileCategory,
    docType: DocumentType,
  ): Promise<ApplicantDocument> {
    const mediaFile = await this.fileService.uploadFile(
      file,
      fileCategory,
      docType,
    );

    // B. Check for existing document mapping (Upsert)
    let existingDoc = await queryRunner.manager.findOne(ApplicantDocument, {
      where: {
        applicationId,
        documentType: docType,
      },
    });

    if (existingDoc) {
      existingDoc.mediaFileId = mediaFile.id;
      existingDoc.mediaFile = mediaFile;
      existingDoc.status = DocumentVerificationStatus.PENDING;
      existingDoc.rejectionReason = undefined;
    } else {
      existingDoc = queryRunner.manager.create(ApplicantDocument, {
        applicationId,
        documentType: docType,
        mediaFileId: mediaFile.id,
        mediaFile: mediaFile,
        status: DocumentVerificationStatus.PENDING,
      });
    }

    return await queryRunner.manager.save(ApplicantDocument, existingDoc);
  }

  private mapToDetailDto(doc: ApplicantDocument): DocumentDetailDto {
    return {
      documentId: doc.id,
      mediaFileId: doc.mediaFile.id,
      documentType: doc.documentType,
      fileName: doc.mediaFile.fileName,
      originalFileName: doc.mediaFile.originalFileName,
      fileType: doc.mediaFile.fileType,
      status: doc.status,
    };
  }
  private validateImageFile(
    file: Express.Multer.File,
    fieldName: string,
  ): void {
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    const maxSizeBytes = 2 * 1024 * 1024; // 2MB

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `${fieldName} must be a valid JPEG or PNG file.`,
      );
    }

    if (file.size > maxSizeBytes) {
      throw new BadRequestException(
        `${fieldName} size exceeds maximum limit of 2MB.`,
      );
    }
  }

  async lockPersonalDetails(applicationId: string): Promise<ApplicantProfile> {
    const detail = await this.getPersonalDetailsByApplicationId(applicationId);

    if (detail.submissionStatus !== SubmissionStatus.SUBMITTED) {
      throw new ConflictException(
        'Only submitted personal details can be locked.',
      );
    }

    detail.submissionStatus = SubmissionStatus.LOCKED;
    return this.personalDetailsRepo.save(detail);
  }

  async unlock(applicationId: string): Promise<ApplicantProfile> {
    const detail = await this.getPersonalDetailsByApplicationId(applicationId);

    if (detail.submissionStatus !== SubmissionStatus.LOCKED) {
      throw new ConflictException('Only locked records can be unlocked.');
    }

    detail.submissionStatus = SubmissionStatus.DRAFT;
    return this.personalDetailsRepo.save(detail);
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
  // ─────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ─────────────────────────────────────────────────────────────

  /**
   * Fetch record and assert it is editable.
   * Guards all write operations.
   */
  private async getEditableRecord(
    applicationId: string,
  ): Promise<ApplicantProfile> {
    const detail = await this.personalDetailsRepo.findOne({
      where: { applicationId },
    });
    if (!detail) {
      throw new NotFoundException(
        'Personal details record not found. Please contact support.',
      );
    }

    if (!detail.isEditable) {
      throw new ForbiddenException(
        `Personal details cannot be modified. Current status: ${detail.submissionStatus}.`,
      );
    }
    return detail;
  }

  private async validateLocationRefs(
    dto: Partial<SaveDraftDto | SubmitPersonalDetailsDto>,
  ): Promise<void> {
    const checks: Array<Promise<void>> = [];

    if (dto.stateId) {
      checks.push(this.assertStateExists(dto.stateId));
    }

    if (dto.districtId) {
      checks.push(this.assertDistrictExists(dto.districtId));
    }

    await Promise.all(checks);
  }
  private async assertStateExists(stateId: number): Promise<void> {
    const state = await this.stateRepo.findOne({
      where: { id: stateId, isActive: true },
    });
    if (!state) {
      throw new BadRequestException(`State with ID ${stateId} does not exist.`);
    }
  }

  private async assertDistrictExists(districtId: number): Promise<void> {
    const district = await this.districtRepo.findOne({
      where: { id: districtId, isActive: true },
    });
    if (!district) {
      throw new BadRequestException(
        `District with ID ${districtId} does not exist.`,
      );
    }
  }
}
