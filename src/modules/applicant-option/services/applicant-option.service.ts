import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull, FindOptionsWhere } from 'typeorm';
import * as jsonLogic from 'json-logic-js';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Course } from '../../courses/entities/course.entity';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';
import { FlatEligibleOptionsResponse } from '../interfaces/eligible-option-response.interfaces';
import { FlatEligibleOptionsFilterDto } from '../interfaces/eligible-option-filter.interface';
import { ContextEnricherService } from '../../rules/services/context-enricher.service';

const ACTIVE_COURSES_CACHE_KEY = 'courses:active_eligible';
const COURSES_TTL_MS = 10 * 60 * 1000; // 10 minutes

@Injectable()
export class ApplicantOptionService {
  private readonly logger = new Logger(ApplicantOptionService.name);

  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,

    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepository: Repository<CollegeCourse>,

    private readonly contextEnricher: ContextEnricherService,

    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) { }

  // ─────────────────────────────────────────────────────────────────────────
  //  Course cache
  // ─────────────────────────────────────────────────────────────────────────

  private async getActiveCourses(): Promise<Course[]> {
    const cached = await this.cacheManager.get<Course[]>(ACTIVE_COURSES_CACHE_KEY);
    if (cached) {
      this.logger.debug('Course list served from cache');
      return cached;
    }

    const courses = await this.courseRepository.find({
      where: { isActive: true, isAdmissionOpen: true, deletedAt: IsNull() },
      select: {
        id: true,
        courseCode: true,
        courseName: true,
        eligibilityRule: true,
        eligibilityDescription: true,
      },
    });

    await this.cacheManager.set(ACTIVE_COURSES_CACHE_KEY, courses, COURSES_TTL_MS);
    this.logger.log(`Cached ${courses.length} active courses`);
    return courses;
  }

  /** Call from CourseService whenever a course is created, updated, or deleted. */
  async invalidateCoursesCache(): Promise<void> {
    await this.cacheManager.del(ACTIVE_COURSES_CACHE_KEY);
    this.logger.log('Active courses cache invalidated');
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Eligibility rule evaluator
  // ─────────────────────────────────────────────────────────────────────────

  private evaluateRule(
    rule: Record<string, any> | null | boolean,
    context: StudentEvaluationContext,
  ): boolean {
    if (rule === null || rule === false) return false; // explicitly closed
    if (rule === true) return true;            // open to all
    try {
      return Boolean(jsonLogic.apply(rule as object, context));
    } catch {
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Main method
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns courses the student is eligible for, together with the colleges
   * that offer them.
   *
   * Flow:
   *  1. Load active courses (cache) + enrich context (relaxations) — parallel
   *  2. Evaluate each course's eligibilityRule against the ENRICHED context
   *  3. Fetch college-course mappings for eligible course IDs only
   *  4. Build flat response
   */
  async getFlatEligibleOptions(
    context: StudentEvaluationContext,
    filters?: FlatEligibleOptionsFilterDto,
  ): Promise<FlatEligibleOptionsResponse> {

    const empty: FlatEligibleOptionsResponse = {
      eligibleCourses: [],
      offeredColleges: [],
      collegeCourseMappings: [],
    };

    // ── Step 1: parallel — load courses from cache + enrich context via global rules ──
    const [allCourses, enrichedContext] = await Promise.all([
      this.getActiveCourses(),
      this.contextEnricher.enrichForEligibility(context),
    ]);

    if (!allCourses.length) return empty;

    // ── Step 2: evaluate eligibility in-memory (no DB, rules already cached) ──
    let eligibleCourses = allCourses.filter((course) =>
      this.evaluateRule(course.eligibilityRule, enrichedContext),
    );

    // Optional: narrow to a specific course (used when a student pre-selects)
    if (filters?.courseId) {
      eligibleCourses = eligibleCourses.filter((c) => c.id === filters.courseId);
    }

    if (!eligibleCourses.length) return empty;

    // ── Step 3: fetch college-course mappings for eligible courses ──
    const eligibleCourseIds = eligibleCourses.map((c) => c.id);

    const ccWhere: FindOptionsWhere<CollegeCourse> = {
      courseId: In(eligibleCourseIds),
      isActive: true,
    };
    if (filters?.collegeId) {
      ccWhere.collegeId = filters.collegeId;
    }

    const activeCollegeCourses = await this.collegeCourseRepository.find({
      where: ccWhere,
      relations: { college: true },
      select: {
        id: true,
        collegeId: true,
        courseId: true,
        seatsCount: true,
        category: true,
        college: {
          id: true,
          collegeCode: true,
          collegeName: true,
          isActive: true,
        },
      },
    });

    // ── Step 4: build flat response ──
    const collegeMap = new Map<string, { id: string; collegeCode: string; collegeName: string }>();
    const mappings: FlatEligibleOptionsResponse['collegeCourseMappings'] = [];

    for (const cc of activeCollegeCourses) {
      if (!cc.college?.isActive) continue;

      collegeMap.set(cc.college.id, {
        id: cc.college.id,
        collegeCode: cc.college.collegeCode,
        collegeName: cc.college.collegeName,
      });

      mappings.push({
        collegeCourseId: cc.id,
        collegeId: cc.collegeId,
        courseId: cc.courseId,
        category: cc.category,
        totalSeats: cc.seatsCount,
      });
    }

    // Keep only courses that have at least one active college offering
    const offeredCourseIds = new Set(mappings.map((m) => m.courseId));
    const finalCourses = eligibleCourses
      .filter((c) => offeredCourseIds.has(c.id))
      .map((c) => ({
        courseId: c.id,
        courseCode: c.courseCode,
        courseName: c.courseName,
        eligibilityDescription: c.eligibilityDescription,
      }));

    const finalColleges = Array.from(collegeMap.values()).map((col) => ({
      collegeId: col.id,
      collegeCode: col.collegeCode,
      collegeName: col.collegeName,
    }))

    return {
      eligibleCourses: finalCourses,
      offeredColleges: finalColleges,
      collegeCourseMappings: mappings,
    };
  }
}
