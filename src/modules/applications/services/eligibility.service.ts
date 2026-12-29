import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import {
  ApplicantReservation,
  getEligibleCategoryCode,
} from '@/modules/reservation/entities/applicant-reservation.entity';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { StudentAcademicProfileDto } from '@/modules/applicant/dto/academic-upload.dto';

/**
 * Builds a StudentAcademicProfileDto from the three source-of-truth tables.
 * Used as a data-assembly layer when a legacy DTO shape is needed.
 *
 * For JSONLogic-based eligibility evaluation use ApplicantOptionService,
 * which operates on StudentEvaluationContext via ContextEnricherService.
 */
@Injectable()
export class EligibilityService {
  constructor(
    @InjectRepository(ApplicantAcademic)
    private readonly academicRepo: Repository<ApplicantAcademic>,

    @InjectRepository(ApplicantReservation)
    private readonly reservationRepo: Repository<ApplicantReservation>,

    @InjectRepository(ApplicantProfile)
    private readonly applicantProfileRepo: Repository<ApplicantProfile>,
  ) {}

  async getApplicantEligibilityProfile(
    applicationId: string,
  ): Promise<StudentAcademicProfileDto> {
    const [academic, reservation, profile] = await Promise.all([
      this.academicRepo.findOne({
        where: { applicationId },
        relations: {
          subjectMarks: {
            sectionSubject: { subject: true, boardSection: { section: true } },
          },
          educationBoard: true,
          academicStream: true,
        },
      }),
      this.reservationRepo.findOne({
        where: { applicationId },
        relations: { category: true },
      }),
      this.applicantProfileRepo.findOne({ where: { applicationId } }),
    ]);

    if (!academic) {
      throw new NotFoundException(
        `Academic details not found for application: ${applicationId}`,
      );
    }
    if (!reservation) {
      throw new NotFoundException(
        `Reservation details not found for application: ${applicationId}`,
      );
    }
    if (!profile) {
      throw new NotFoundException(
        `Profile not found for application: ${applicationId}`,
      );
    }

    return {
      applicationId,
      board: academic.educationBoard.name as any,
      stream: academic.academicStream?.streamName as any,
      totalMarksObtained: academic.totalObtainedMark,
      totalMaxMarks: academic.totalMaxMark,
      yearAttempts: academic.numberOfAppearance,
      subjects: academic.subjectMarks.map((m) => ({
        subjectName: m.sectionSubject.subject.subjectName,
        marksObtained: m.obtainedMarks,
        maxMarks: m.maxMarks,
      })),
      category: getEligibleCategoryCode(
        reservation,
        profile.isKeralite,
      ) as StudentAcademicProfileDto['category'],
      districtId: (profile as any).districtId ?? null,
      prefPrivate: reservation.prefPrivate ?? false,
      hasNss: reservation.hasNss,
      hasNcc: reservation.hasNcc,
      nccCertType: reservation.nccCertificateType,
      hasSpc: reservation.hasSpc,
      hasScouts: reservation.hasScouts,
      isExServiceDependent: reservation.isExServiceDependent,
      nssOrNccOrSpc:
        reservation.hasNss || reservation.hasNcc || reservation.hasSpc,
    };
  }
}
