export interface OptionIndexMarkResult {
  courseId: string;
  collegeId: string;
  baseMark: number;
  totalBonus: number;
  totalWeightage: number;
  totalDeduction: number;
  finalIndexMark: number;
  breakdown: {
    appliedBonusRules: any[];
    appliedWeightageRules: any[];
    appliedDeductionRules: any[];
  };
}