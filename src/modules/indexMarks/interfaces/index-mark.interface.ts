import type {AppliedRule} from '@/modules/rules/interfaces/option-index-mark.interface';
export type AppliedRuleDetail=AppliedRule;
export interface IndexMarkBreakdown {
  baseMark: number;
  totalBonus: number;
  totalWeightage: number;
  totalDeduction: number;
  breakdown: {
    appliedBonusRules: AppliedRuleDetail[];
    appliedWeightageRules: AppliedRuleDetail[];
    appliedDeductionRules: AppliedRuleDetail[];
  };
}

export interface IndexComputationJobData {
  computationRequestId: string;
  applicantOptionId: string;
  applicationId: string;
  collegeCourseId: string;
}
