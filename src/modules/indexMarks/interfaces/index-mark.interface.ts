export interface AppliedRuleDetail {
  ruleName?: string;
  description?: string;
  marks: number;
  [key: string]: any; // Allows flexible metadata from JSONLogic execution
}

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
  applicantOptionId: string;
  applicationId: string;
  collegeCourseId: string;
}
