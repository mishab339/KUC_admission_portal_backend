import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { Repository } from 'typeorm';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import * as jsonLogic from 'json-logic-js';

export interface EligibilityResult {
  isEligible: boolean;
  reason: string | null;
}

@Injectable()
export class EvaluationService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
  ) {
    this.registerCustomJsonLogicOperators();
  }

  async checkCourseEligibility(
    courseId: string,
    context: StudentEvaluationContext,
  ): Promise<EligibilityResult> {
    const course = await this.courseRepo.findOne({ where: { id: courseId } });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found.`);
    }
    if (!course.eligibilityRule) {
      return { isEligible: true, reason: null };
    }
    try {
      const isEligible = Boolean(
        jsonLogic.apply(course.eligibilityRule, context),
      );
      if (!isEligible) {
        return {
          isEligible: false,
          reason:
            course.eligibilityDescription ||
            `Minimum entry requirements for ${course.courseName} not met.`,
        };
      }
      return { isEligible: true, reason: null };
    } catch (error: any) {
      return {
        isEligible: false,
        reason: `Eligibility evaluation error: ${error.message}`,
      };
    }
  }

  private registerCustomJsonLogicOperators() {
    jsonLogic.add_operation(
      'HAS_SUBJECT',
      (
        context: StudentEvaluationContext,
        subjectName: string,
        minMarks = 0,
      ) => {
        if (!context || !context.subjectMarks) return false;
        const score = context.subjectMarks[subjectName.toUpperCase()];
        return score !== undefined && score >= minMarks;
      },
    );

    jsonLogic.add_operation(
      'IN_STREAM',
      (context: StudentEvaluationContext, stream: string) => {
        return context.stream === stream;
      },
    );
  }
}
