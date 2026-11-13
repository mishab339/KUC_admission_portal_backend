import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '@/modules/applicant/entities/applicant-profile.entity';
import { RegisterApplicantDto } from '@/modules/applications/dto/register-applicant.dto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CreateApplicantProfileDto } from '@/modules/applicant/dto/create-applicant.dto';
import { State } from '@/modules/location/entities/state.entity';
import { District } from '@/modules/location/entities/district.entity';
import { SubmitApplicantProfileDto } from '@/modules/applicant/dto/submit-profile.dto';
import { StudentAcademicProfileDto } from '@/modules/applicant/dto/academic-upload.dto';
import { AcademicService } from '@/modules/academics/services/academic.service';
import { ReservationService } from '@/modules/reservation/services/reservation.service';
import {
  CategoryType,
  StudentEvaluationContext,
} from '@/modules/applicant/interfaces/student-evaluation.interface';

export class ApplicantService {
  private readonly logger = new Logger(ApplicantService.name);
  constructor(
    @InjectRepository(ApplicantProfile)
    private readonly applicantRepo: Repository<ApplicantProfile>,
    @InjectRepository(State)
    private readonly stateRepo: Repository<State>,
    @InjectRepository(District)
    private readonly districtRepo: Repository<District>,
    private readonly academicService: AcademicService,
    private readonly reservationService: ReservationService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    dto: CreateApplicantProfileDto,
    manager?: EntityManager,
  ): Promise<ApplicantProfile> {
    const entityManager =
      manager?.getRepository(ApplicantProfile) ?? this.applicantRepo;

    const exists = await entityManager.exists({
      where: { applicationId: dto.applicationId },
    });

    await this.existEmailAndPhone(dto.email, dto.mobileNumber);
    await this.existingAadhaar(dto.aadhaarNumber);

    if (exists) {
      throw new ConflictException('Applicant profile already exists.');
    }

    const profile = entityManager.create({
      ...dto,
      submissionStatus: SubmissionStatus.PENDING,
    });

    return entityManager.save(profile);
  }

  async submit(
    applicationId: string,
    dto: SubmitApplicantProfileDto,
    manager?: EntityManager,
  ): Promise<ApplicantProfile> {
    const entityManager =
      manager?.getRepository(ApplicantProfile) ?? this.applicantRepo;

    const profile = await this.getEditableRecord(applicationId, manager);

    await this.validateLocationRefs(dto);

    const { email, mobileNumber, ...updatableData } = dto;

    Object.assign(profile, {
      ...updatableData,
      dateOfBirth: new Date(dto.dateOfBirth),
      submissionStatus: SubmissionStatus.SUBMITTED,
      submittedAt: new Date(),
      lastSavedAt: new Date(),
    });

    const submittedProfile = await entityManager.save(profile);

    this.logger.log(
      `Applicant profile submitted for application ${applicationId}`,
    );

    return submittedProfile;
  }

  async getApplicantProfileByAppId(
    applicationId: string,
  ): Promise<ApplicantProfile> {
    const detail = await this.applicantRepo.findOne({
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

  async getApplicantEligibilityAndIndexingData(
    applicationId: string,
  ): Promise<StudentEvaluationContext> {
    if (!applicationId) {
      throw new BadRequestException('Application ID must be provided');
    }
    const [academic, reservation, profile] = await Promise.all([
      this.academicService.findByAppId(applicationId),
      this.reservationService.getApplicantReservation(applicationId),
      this.getApplicantProfileByAppId(applicationId),
    ]);

    if (!academic) {
      throw new NotFoundException(
        `Academic details not found for student ID: ${applicationId}`,
      );
    }

    if (!reservation) {
      throw new NotFoundException(
        `Reservation details not found for student ID: ${applicationId}`,
      );
    }

    if (!profile) {
      throw new NotFoundException(
        `Profile details not found for student ID: ${applicationId}`,
      );
    }

    // Build the JSONLogic-ready dictionaries directly from the database query
    const subjectsStudied: string[] = [];
    const optionalSubject: string[] = [];
    const subjectMarks: Record<string, number> = {};
    const subjectMaxMarks: Record<string, number> = {};

    academic.subjectMarks?.forEach((m) => {
      const name = m.sectionSubject.subject.subjectName;
      const isOptional = m.sectionSubject.boardSection.isElective;
      if (isOptional) {
        optionalSubject.push(name);
      }
      subjectsStudied.push(name);
      subjectMarks[name] = m.obtainedMarks;
      subjectMaxMarks[name] = m.maxMarks;
    });
    // Return the universal context
    return {
      applicationId,
      dob: new Date(profile.dateOfBirth).toISOString().split('T')[0],
      board: academic.educationBoard.name as any,
      stream: academic.academicStream?.streamName as any,
      category: (reservation.category.name as CategoryType) || 'GENERAL',
      districtId: profile.districtId ?? null,
      taluk: profile.taluk ?? null,
      numberOfAppearance: academic.numberOfAppearance,

      totalMarksObtained: academic.totalObtainedMark,
      totalMaxMarks: academic.totalMaxMark,
      aggregatePercent:
        academic.totalMaxMark > 0
          ? parseFloat(
              (
                (academic.totalObtainedMark / academic.totalMaxMark) *
                100
              ).toFixed(2),
            )
          : 0,

      subjectsStudied,
      subjectMarks,
      subjectMaxMarks,
      optionalSubject,

      hasNss: Boolean(reservation.hasNss),
      hasNcc: Boolean(reservation.hasNcc),
      nccCertType: reservation.nccCertificateType || null,
      hasSpc: Boolean(reservation.hasSpc),
      hasScouts: Boolean(reservation.hasScouts),
      isExServiceDependent: Boolean(reservation.isExServiceDependent),
      // nssOrNccOrSpc: Boolean(
      //   reservation.hasNss || reservation.hasNcc || reservation.hasSpc,
      // ),
      prefPrivate: Boolean(reservation.prefPrivate),
    };
  }

  async lockPersonalDetails(applicationId: string): Promise<ApplicantProfile> {
    const detail = await this.getApplicantProfileByAppId(applicationId);

    if (detail.submissionStatus !== SubmissionStatus.SUBMITTED) {
      throw new ConflictException(
        'Only submitted personal details can be locked.',
      );
    }

    detail.submissionStatus = SubmissionStatus.LOCKED;

    return this.applicantRepo.save(detail);
  }

  async unlock(applicationId: string): Promise<ApplicantProfile> {
    const detail = await this.getApplicantProfileByAppId(applicationId);

    if (detail.submissionStatus !== SubmissionStatus.LOCKED) {
      throw new ConflictException('Only locked records can be unlocked.');
    }

    detail.submissionStatus = SubmissionStatus.DRAFT;
    return this.applicantRepo.save(detail);
  }
  //===============================================================
  //                  PRIVATE HELPER METHODS
  //===============================================================

  private async getEditableRecord(
    applicationId: string,
    manager?: EntityManager,
  ): Promise<ApplicantProfile> {
    const entityManager =
      manager?.getRepository(ApplicantProfile) ?? this.applicantRepo;

    const detail = await entityManager.findOne({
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
    dto: Partial<SubmitApplicantProfileDto>,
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

  private async existEmailAndPhone(email: string, mobileNumber: string) {
    const existingApplicant = await this.applicantRepo.findOne({
      select: { email: true, mobileNumber: true },
      where: [{ email }, { mobileNumber }],
    });

    if (!existingApplicant) return;

    if (existingApplicant?.email === email) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    if (existingApplicant?.mobileNumber === mobileNumber) {
      throw new ConflictException(
        'An account with this mobile number already exists.',
      );
    }
  }

  private async existingAadhaar(aadhaarNumber: string): Promise<void> {
    const existing = await this.applicantRepo.findOne({
      where: { aadhaarNumber },
    });

    if (existing) {
      throw new ConflictException(
        'An account with this Aadhaar number already exists.',
      );
    }
  }
}
