import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull } from 'typeorm';
import * as jsonLogic from 'json-logic-js';
import { Course } from '../../courses/entities/course.entity';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';
import { FlatEligibleOptionsResponse } from '../interfaces/eligible-option-response.interfaces';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';

@Injectable()
export class ApplicantOptionService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,

    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepository: Repository<CollegeCourse>,
  ) { }

  /**
   * Evaluates student context against all active courses using JSONLogic
   * and maps corresponding colleges for standalone dropdowns.
   */
  async getFlatEligibleOptions(
    context: StudentEvaluationContext,
  ): Promise<FlatEligibleOptionsResponse> {
    // 1. Fetch ALL active open courses
    const allCourses = await this.courseRepository.find({
      where: { isActive: true, isAdmissionOpen: true, deletedAt: IsNull() },
      select: ['id', 'courseCode', 'courseName', 'eligibilityRule', 'eligibilityDescription'],
    });


    if (!allCourses || allCourses.length === 0) {
      return { eligibleCourses: [], offeredColleges: [], collegeCourseMappings: [] };
    }
    // 2. Evaluate JSONLogic rules in-memory against StudentEvaluationContext
    const eligibleCourses = allCourses.filter((course) => {
      if (!course.eligibilityRule) return true; // Open to all if no rule defined
      try {
        return Boolean(jsonLogic.apply(course.eligibilityRule, context));
      } catch {
        return false;
      }
    });

    if (eligibleCourses.length === 0) {
      return {
        eligibleCourses: [],
        offeredColleges: [],
        collegeCourseMappings: [],
      };
    }

    // 3. Extract eligible Course UUIDs and query CollegeCourse table
    const eligibleCourseIds: string[] = eligibleCourses.map((c) => c.id);

    const activeCollegeCourses = await this.collegeCourseRepository.find({
      where: {
        courseId: In(eligibleCourseIds),
        isActive: true,
      },
      relations: {
        college: true,
        course: true
      },
    });

    // 4. Extract unique colleges and build flat lookup arrays
    const collegeMap = new Map<
      string,
      { id: string; collegeCode: string; collegeName: string }
    >();
    const mappings: FlatEligibleOptionsResponse['collegeCourseMappings'] = [];

    for (const cc of activeCollegeCourses) {
      if (cc.college && cc.college.isActive) {
        collegeMap.set(cc.college.id, {
          id: cc.college.id,
          collegeCode: cc.college.collegeCode,
          collegeName: cc.college.collegeName,
        });

        mappings.push({
          collegeCourseId: cc.id,
          collegeId: cc.collegeId,
          courseId: cc.courseId, // UUID string
          category: cc.category,
          totalSeats: cc.seatsCount,
        });
      }
    }

    // 5. Keep only courses that have at least 1 college offering them
    const validCourseIds = new Set(mappings.map((m) => m.courseId));
    const finalCourses = eligibleCourses
      .filter((c) => validCourseIds.has(c.id))
      .map((c) => ({
        courseId: c.id, // UUID string
        courseCode: c.courseCode,
        courseName: c.courseName,
        eligibilityDescription: c.eligibilityDescription,
      }));

    const finalColleges = Array.from(collegeMap.values()).map((col) => ({
      collegeId: col.id,
      collegeCode: col.collegeCode,
      collegeName: col.collegeName,
    }));

    return {
      eligibleCourses: finalCourses,
      offeredColleges: finalColleges,
      collegeCourseMappings: mappings,
    };
  }
}
