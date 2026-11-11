export interface CollegeCourseRuleContext {
  id: string;
  collegeId: string;
  courseId: string;
  eligibilityRule: unknown;
  indexRule: unknown;
  courseSubject: string | null;
  ruleSetVersion?: string | null;
}
