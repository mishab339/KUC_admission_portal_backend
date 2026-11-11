import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { IndexMarkBreakdown } from '@/modules/indexMarks/interfaces/index-mark.interface';

/**
 * ADAPT THIS to whatever your existing json-logic-engine wrapper looks like.
 * Per your notes you already have eligibilityRule / indexRule fields on
 * Course and a rule engine service — this interface is the contract the
 * OptionService needs from it. Implement it as a thin wrapper around your
 * real service, or rename this to match your existing service directly.
 */
export interface IndexRuleEngine {
  /**
   * Evaluate a course's eligibilityRule against a candidate's academic
   * profile. Returns false + a reason if the candidate doesn't qualify.
   */
  evaluateEligibility(
    eligibilityRule: unknown,
    profile: StudentEvaluationContext,
  ): { eligible: boolean; reason?: string };

  /**
   * Evaluate a course's indexRule against a candidate's academic profile.
   * Must return both the final numeric mark and a breakdown of how it was
   * composed, since the UI needs to show the breakdown to the student.
   */
  evaluateIndexMark(
    indexRule: unknown,
    profile: StudentEvaluationContext,
  ): { indexMark: number; components: IndexMarkBreakdown['breakdown'] };
}

/** Minimal shape your CollegeCourse repository lookup needs to expose to this module */
export interface CollegeCourseRuleContext {
  id: string;
  collegeId: string;
  courseId: string;
  eligibilityRule: unknown;
  indexRule: unknown;
  ruleSetVersion?: string | null;
}