import type { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import {
  getEligibleCategoryCode,
  type ApplicantReservation,
} from '@/modules/reservation/entities/applicant-reservation.entity';
import type { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import type {
  CategoryType,
  StudentEvaluationContext,
} from '@/modules/applicant/interfaces/student-evaluation.interface';
import { buildAcademicRuleInputs } from './academic-rule-inputs';

export function buildStudentEvaluationContext(
  applicationId: string,
  academic: ApplicantAcademic,
  reservation: ApplicantReservation,
  profile: ApplicantProfile,
): StudentEvaluationContext {
  const inputs = buildAcademicRuleInputs(academic);

  const hasQualifyingScoutsCertificate = Boolean(
    reservation.hasScouts && reservation.hasRajyamudraOrNanmamudra,
  );

  return {
    applicationId,
    dob: new Date(profile.dateOfBirth).toISOString().split('T')[0],
    ...inputs,
    relaxedAggregatePercent: inputs.aggregatePercent,
    category: getEligibleCategoryCode(reservation, profile.isKeralite) as CategoryType,
    isPwbd: !!reservation.isPwbd,
    certificates: {
      NCC_B: !!reservation.hasNcc && reservation.nccCertificateType === 'B',
      NCC_C: !!reservation.hasNcc && reservation.nccCertificateType === 'C',
      RajyamudraOrNanmamudra: hasQualifyingScoutsCertificate,
    },
    districtId: profile.districtId ?? null,
    taluk: profile.taluk ?? null,
    numberOfAppearance: academic.numberOfAppearance,
    hasNss: Boolean(reservation.hasNss),
    hasNcc: Boolean(reservation.hasNcc),
    nccCertType: reservation.nccCertificateType || null,
    hasSpc: Boolean(reservation.hasSpc),
    hasScouts: hasQualifyingScoutsCertificate,
    isExServiceDependent: Boolean(reservation.isExServiceDependent),
    prefPrivate: Boolean(reservation.prefPrivate),
  };
}
