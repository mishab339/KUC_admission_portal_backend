import {CourseRuleType} from '@/modules/rules/validation/course-logic';
import type { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import type { Course } from '@/modules/courses/entities/course.entity';
import { evaluateCourseRule } from './course-logic';

type CourseEligibilityCriteria = Pick<
  Course,
  'eligibilityRule' | 'courseCode' | 'metadata'
>;

export function meetsCourseEligibilityRequirements(
  course: CourseEligibilityCriteria,
  eligibilityContext: StudentEvaluationContext,
) {
  return evaluateCourseRule(
    course.eligibilityRule,
    eligibilityContext,
    CourseRuleType.ELIGIBILITY,
  ) as boolean;
}
