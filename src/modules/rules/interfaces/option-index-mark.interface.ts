import type { ElectiveSelection } from '@/modules/applicant/interfaces/student-evaluation.interface';

export interface OptionElectiveSelection extends ElectiveSelection {
  combinationCount: number;
  eligibleCombinationCount: number;
}

export interface AppliedRule {
  ruleKey:string;
  label:string;
  marks:number;
}

export interface IndexMarkBreakdown {
  appliedBonusRules: AppliedRule[];
  appliedWeightageRules: AppliedRule[];
  appliedDeductionRules: AppliedRule[];
}

export interface OptionIndexMarkResult {
  courseId: string;
  collegeId: string;
  electiveSelection?: OptionElectiveSelection;
  tieSubjectMark: number | null;
  baseMark: number;
  totalBonus: number;
  totalWeightage: number;
  totalDeduction: number;
  finalIndexMark: number;
  breakdown: IndexMarkBreakdown;
}
