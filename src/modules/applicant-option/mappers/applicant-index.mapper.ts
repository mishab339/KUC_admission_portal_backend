import type { OptionIndexMarkResult } from '@/modules/rules/interfaces/option-index-mark.interface';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';

export function mapIndexResultToFields(result: OptionIndexMarkResult | null) {
  const status = IndexComputationStatus.COMPUTED;
  if (!result) {
    return {
      status,
      isEligible: false,
      ineligibilityReason: 'Candidate does not meet the eligibility criteria',
      totalIndex: null,
      subjectMark: null,
      breakdown: null,
    };
  }

  const {
    finalIndexMark,
    tieSubjectMark,
    baseMark,
    totalBonus,
    totalWeightage,
    totalDeduction,
    breakdown,
  } = result;
  return {
    status,
    isEligible: true,
    ineligibilityReason: null,
    totalIndex: finalIndexMark.toFixed(10),
    subjectMark: tieSubjectMark?.toFixed(10) ?? null,
    breakdown: {
      baseMark,
      totalBonus,
      totalWeightage,
      totalDeduction,
      breakdown,
    },
  };
}
