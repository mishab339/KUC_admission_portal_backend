import { meetsCourseEligibilityRequirements } from '@/modules/rules/validation/course-eligibility';
import { ContextEnricherService } from '@/modules/rules/services/context-enricher.service';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { Repository } from 'typeorm';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';

export interface EligibilityResult {
  isEligible: boolean;
  reason: string | null;
}

@Injectable()
export class EvaluationService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
    private readonly enricher: ContextEnricherService,
  ) {}

  evaluateCourseEligibility(
    course: Pick<Course, 'courseCode' | 'eligibilityRule' | 'metadata'>,
    originalContext: StudentEvaluationContext,
    relaxedEligibilityContext: StudentEvaluationContext,
  ) {
    return meetsCourseEligibilityRequirements(
      course,
      relaxedEligibilityContext,
    );
  }

  prepareCourseEligibilityContext(context: StudentEvaluationContext) {
    return this.enricher.enrichForEligibility(context);
  }

  async checkCourseEligibility(
    courseId: string,
    context: StudentEvaluationContext,
  ): Promise<EligibilityResult> {
    const course = await this.courseRepo.findOne({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');
    if (!course.isInCap || !course.isActive || !course.isAdmissionOpen)
      return { isEligible: false, reason: 'Programme is unavailable for CAP' };
    const eligibilityContext =
      await this.prepareCourseEligibilityContext(context);
    const isEligibleForCourse = this.evaluateCourseEligibility(
      course,
      context,
      eligibilityContext,
    );
    return {
      isEligible: isEligibleForCourse,
      reason: isEligibleForCourse
        ? null
        : course.eligibilityDescription || 'Entry requirements not met',
    };
  }
}
