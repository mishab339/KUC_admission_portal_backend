import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { buildStudentEvaluationContext } from '@/modules/rules/context/student-evaluation-context';
import { BadRequestException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  ApplicantAcademic,
  AcademicLevel,
} from '@/modules/academics/entities/applicant-academic.entity';
import type { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';

export async function calculateCurrentOptionIndices(
  manager: EntityManager,
  applicationId: string,
  options: ApplicantOption[],
) {
  // Read one consistent set of inputs for all preferences under the application lock.
  const academic = await manager.findOne(ApplicantAcademic, {
    where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    relations: {
      educationBoard: true,
      academicStream: true,
      subjectMarks: { sectionSubject: { subject: true, boardSection: { section: true } } },
    },
  });

  const reservation = await manager.findOne(ApplicantReservation, {
    where: { applicationId },
    relations: { category: true },
  });

  const profile = await manager.findOneBy(ApplicantProfile, { applicationId });

  const activeRuleSets = await manager.find(GlobalRuleSet, {
    where: { isActive: true },
    relations: { rules: true },
  });
  if (
    !academic ||
    !reservation?.category?.isActive ||
    !profile ||
    activeRuleSets.length !== 1
  )
    throw new BadRequestException(
      'Complete the applicant details and configure one active rule set',
    );

  const studentContext = buildStudentEvaluationContext(
    applicationId,
    academic,
    reservation,
    profile,
  );

  return options.map((option) => {
    const offering = option.collegeCourse;

    const result = IndexCalculationService.evaluateLoadedOption(
      offering.courseId,
      offering.collegeId,
      offering.course,
      offering.college,
      activeRuleSets[0],
      studentContext,
    );

    if (!result)
      return {
        applicantOptionId: option.id,
        computationRequestId: null,
        status: IndexComputationStatus.COMPUTED,
        isEligible: false,
        ineligibilityReason: 'Candidate does not meet the eligibility criteria',
        errorMessage: null,
        attempts: 0,
        computedAt: new Date(),
        totalIndex: null,
        subjectMark: null,
        breakdown: null,
      };

    const {
      courseId,
      collegeId,
      finalIndexMark,
      tieSubjectMark,
      ...breakdown
    } = result;

    return {
      applicantOptionId: option.id,
      computationRequestId: null,
      status: IndexComputationStatus.COMPUTED,
      isEligible: true,
      ineligibilityReason: null,
      errorMessage: null,
      attempts: 0,
      computedAt: new Date(),
      totalIndex: finalIndexMark.toFixed(10),
      subjectMark: tieSubjectMark?.toFixed(10) ?? null,
      breakdown,
    };
  });
}
