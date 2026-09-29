import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull, FindOptionsWhere, DataSource } from 'typeorm';
import * as jsonLogic from 'json-logic-js';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { FlatEligibleOptionsResponse } from '@/modules/applicant-option/interfaces/eligible-option-response.interfaces';
import { FlatEligibleOptionsFilterDto } from '@/modules/applicant-option/interfaces/eligible-option-filter.interface';
import { ContextEnricherService } from '@/modules/rules/services/context-enricher.service';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { CollegeCourseRuleContext } from '@/modules/applicant-option/interfaces/college-course-rule.interface';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { MAX_OPTIONS_PER_APPLICATION } from '@/modules/applicant-option/constant/option.contant';
import { EvaluationService } from '@/modules/applicant-option/services/evaluation.service';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { ApplicantIndexService } from '@/modules/applicant-option/services/applicant-index.service';
import { InjectQueue } from '@nestjs/bullmq';
import {
  INDEX_COMPUTATION_MODE,
  INDEX_COMPUTATION_QUEUE,
} from '@/modules/indexMarks/constants/index-mark.constant';
import { IndexComputationMode } from '@/modules/indexMarks/types/index-mark.type';
import { Queue } from 'bullmq';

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
    @InjectRepository(ApplicantOption)
    private readonly applicantOptionRepo: Repository<ApplicantOption>,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    @InjectRepository(ApplicantIndex)
    private readonly applicantIndexRepo: Repository<ApplicantIndex>,

    private readonly evaluationService: EvaluationService,
    private readonly IndexCalculationService: IndexCalculationService,
    private readonly applicantIndexService: ApplicantIndexService,

    private readonly applicantService: ApplicantService,
    @InjectDataSource()
    private readonly dataSource: DataSource,

    // @Optional()
    @InjectQueue(INDEX_COMPUTATION_QUEUE)
    private readonly indexQueue: Queue | null,

    @Optional()
    @Inject(INDEX_COMPUTATION_MODE)
    private readonly computationMode: IndexComputationMode = 'queued',
    private readonly contextEnricher: ContextEnricherService,

    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────
  //  Course cache
  // ─────────────────────────────────────────────────────────────────────────

  private async getActiveCourses(): Promise<Course[]> {
    const cached = await this.cacheManager.get<Course[]>(
      ACTIVE_COURSES_CACHE_KEY,
    );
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

    await this.cacheManager.set(
      ACTIVE_COURSES_CACHE_KEY,
      courses,
      COURSES_TTL_MS,
    );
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
    if (rule === true) return true; // open to all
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
      eligibleCourses = eligibleCourses.filter(
        (c) => c.id === filters.courseId,
      );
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
    const collegeMap = new Map<
      string,
      { id: string; collegeCode: string; collegeName: string }
    >();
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
    }));

    return {
      eligibleCourses: finalCourses,
      offeredColleges: finalColleges,
      collegeCourseMappings: mappings,
    };
  }

  // async saveApplicantOptions(
  //   application: Application,
  //   dto: UploadApplicantOptionsDto,
  // ): Promise<ApplicantOption[]> {
  //   const { options } = dto;

  //   const applicationId = application.id;

  //   // 1. Double-check option limit constraint
  //   if (options.length > 20) {
  //     throw new BadRequestException('You cannot select more than 20 options.');
  //   }

  //   const courseId = options.map((opt) => opt.collegeCourseId);
  //   if (new Set(courseId).size !== courseId.length) {
  //     throw new BadRequestException(
  //       'Duplicate college courses cannot be selected.',
  //     );
  //   }

  //   const priorities = options.map((opt) => opt.priorityNumber);
  //   if (new Set(priorities).size !== priorities.length) {
  //     throw new BadRequestException(
  //       'Each option must have a unique priority number.',
  //     );
  //   }

  //   return await this.dataSource.transaction(async (entityManager) => {
  //     await entityManager.delete(ApplicantOption, { applicationId });

  //     const newOptionEntries = options.map((opt) =>
  //       entityManager.create(ApplicantOption, {
  //         applicationId,
  //         collegeCourseId: opt.collegeCourseId,
  //         priorityNumber: opt.priorityNumber,
  //         isActive: true,
  //       }),
  //     );

  //     return await entityManager.save(ApplicantOption, newOptionEntries);
  //   });
  // }

  // async create(
  //   application: Application,
  //   uploadDto: UploadApplicantOptionsDto,
  // ): Promise<{ options: ApplicantOption[]; indices: ApplicantIndex[] }> {
  //   const applicationId = application.id;

  //   if (uploadDto.options.length > MAX_OPTIONS_PER_APPLICATION) {
  //     throw new BadRequestException(
  //       'A maximum of 20 options can be submitted.',
  //     );
  //   }

  //   this.assertApplicationEditable(application);

  //   const priorities = new Set<number>();
  //   const courses = new Set<string>();

  //   for (const opt of uploadDto.options) {
  //     if (priorities.has(opt.priorityNumber)) {
  //       throw new BadRequestException(
  //         `Duplicate priority number: ${opt.priorityNumber}`,
  //       );
  //     }
  //     if (courses.has(opt.collegeCourseId)) {
  //       throw new BadRequestException(
  //         `Duplicate course choice ID: ${opt.collegeCourseId}`,
  //       );
  //     }

  //     priorities.add(opt.priorityNumber);
  //     courses.add(opt.collegeCourseId);
  //   }
  //   const context =
  //     await this.applicantService.getApplicantEligibilityAndIndexingData(
  //       applicationId,
  //     );

  //   if (!context) {
  //     throw new NotFoundException('Applicant profile details not found.');
  //   }

  //   // Extract universal tie-breaker values
  //   const englishMark =
  //     context.subjectMarks['ENGLISH'] ?? context.subjectMarks['English'] ?? 0;
  //   const dateOfBirth = context.dob ?? null;

  //   // 3. Process each selected course option
  //   const optionsToSave: ApplicantOption[] = [];
  //   const indicesToSave: ApplicantIndex[] = [];

  //   for (const opt of uploadDto.options) {
  //     const collegeCourse = await this.collegeCourseRepository.findOne({
  //       where: { id: opt.collegeCourseId },
  //       relations: ['courses'],
  //     });

  //     if (!collegeCourse) {
  //       throw new BadRequestException(
  //         `College Course with ID ${opt.collegeCourseId} does not exist.`,
  //       );
  //     }

  //     // Check course eligibility rules
  //     const eligibility = await this.evaluationService.checkCourseEligibility(
  //       collegeCourse.courseId,
  //       context,
  //     );

  //     if (!eligibility.isEligible) {
  //       throw new BadRequestException(
  //         `Applicant is not eligible for choice #${opt.priorityNumber} (${collegeCourse.course.courseName}): ${eligibility.reason}`,
  //       );
  //     }

  //     const calculatedResult =
  //       await this.IndexCalculationService.calculateOptionIndexMark(
  //         collegeCourse.collegeId,
  //         collegeCourse.courseId,
  //         context,
  //       );

  //     const { collegeId, courseId, ...indexMarkData } = calculatedResult;

  //     if (indexMarkData.finalIndexMark !== opt.indexMark) {
  //       throw new BadRequestException(
  //         `Invalid index mark for choice #${opt.priorityNumber} (${collegeCourse.course.courseName}). ` +
  //         `Submitted index mark: ${opt.indexMark}, calculated index mark: ${calculatedResult.finalIndexMark}.`,
  //       );
  //     }

  //     const requiredSubject = collegeCourse.course.tieBreakerSubjectName;
  //     let optedSubjectMark = 0;
  //     if (
  //       requiredSubject &&
  //       context.subjectMarks[requiredSubject] !== undefined
  //     ) {
  //       optedSubjectMark = context.subjectMarks[requiredSubject];
  //     }

  //     // Build Option Entity
  //     const optionEntity = new ApplicantOption();
  //     optionEntity.applicationId = applicationId;
  //     optionEntity.collegeCourseId = opt.collegeCourseId;
  //     optionEntity.priorityNumber = opt.priorityNumber;
  //     optionEntity.isActive = true;
  //     optionsToSave.push(optionEntity);

  //     // const indexEntity = new ApplicantIndex();
  //     // indexEntity.applicationId = applicationId;
  //     // indexEntity.collegeCourseId = opt.collegeCourseId;
  //     // indexEntity.totalIndex = calculatedResult.finalIndexMark;
  //     // indexEntity.indexBreakdown = indexMarkData;
  //     // indexEntity.englishMark = englishMark;
  //     // indexEntity.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
  //     // indexEntity.isEligible = true;
  //     // indexEntity.ineligibilityReason = null;
  //     // indicesToSave.push(indexEntity);
  //   }

  //   return this.dataSource.transaction(async (manager) => {
  //     await manager.delete(ApplicantOption, { applicationId });
  //     await manager.delete(ApplicantIndex, { applicationId });

  //     const savedOptions = await manager.save(ApplicantOption, optionsToSave);
  //     const savedIndices = await manager.save(ApplicantIndex, indicesToSave);

  //     return { options: savedOptions, indices: savedIndices };
  //   });
  // }

  /**
   * Upserts the student's desired ACTIVE option set. Existing rows are
   * matched by (applicationId, collegeCourseId):
   *   - present in payload  -> priority updated, isActive=true
   *   - active but absent from payload -> isActive=false (soft removal)
   *   - new collegeCourseId -> inserted
   * Nothing is ever deleted, preserving full history for audit/grievance.
   */
  async submitOptions(
    application: Application,
    userId: string,
    dto: UploadApplicantOptionsDto,
  ): Promise<ApplicantOption[]> {
    const applicationId = application.id;
    if (application.userId !== userId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }

    this.assertApplicationEditable(application);

    const collegeCourseIds = dto.options.map(
      (option) => option.collegeCourseId,
    );
    
    const collegeCourse = await this.collegeCourseRepository.findBy({
      id: In(collegeCourseIds),
    });

    if (collegeCourse.length !== new Set(collegeCourseIds).size) {
      const found = new Set(collegeCourse.map((c) => c.id));
      const missing = collegeCourseIds.filter((id) => !found.has(id));
      throw new BadRequestException(
        `Unknown or unavailable college course(s): ${missing.join(', ')}`,
      );
    }

    const priorities = dto.options.map(({ priorityNumber }) => priorityNumber);

    if (new Set(priorities).size !== priorities.length) {
      throw new BadRequestException(
        'Each option must have a unique priority number.',
      );
    }

    const newlyActivatedCourseIds: string[] = [];

    const savedOptions = await this.dataSource.transaction(async (manager) => {
      await manager
        .createQueryBuilder()
        .select('id')
        .from(Application, 'application')
        .where('application.id = :applicationId', { applicationId })
        .setLock('pessimistic_write')
        .getRawOne();

      const existing = await manager.find(ApplicantOption, {
        where: { applicationId },
      });

      const existingByCourse = new Map(
        existing.map((option) => [option.collegeCourseId, option]),
      );

      const desiredByCourse = new Map(
        dto.options.map((option) => [option.collegeCourseId, option]),
      );

      // Phase 1: push every row this transaction will touch into a
      // non-colliding negative-priority range. Avoids transient unique-key
      // violations on (applicationId, priorityIfActive) when priorities
      // are being swapped/reassigned among existing active rows.
      const touchedIds = existing
        .filter(
          (option) =>
            desiredByCourse.has(option.collegeCourseId) || option.isActive,
        )
        .map((option) => option.id);

      if (touchedIds.length > 0) {
        await manager
          .createQueryBuilder()
          .update(ApplicantOption)
          .set({ priorityNumber: () => '-(priority_number + 1000)' })
          .whereInIds(touchedIds)
          .execute();
      }

      // Phase 2: apply final desired state.

      for (const [collegeCourseId, input] of desiredByCourse) {
        const row = existingByCourse.get(collegeCourseId);

        if (row) {
          await manager.update(
            ApplicantOption,
            { id: row.id },
            {
              priorityNumber: input.priorityNumber,
              isActive: true,
              updatedBy: userId,
            },
          );

          if (!row.isActive) newlyActivatedCourseIds.push(collegeCourseId);
        } else {
          await manager.insert(ApplicantOption, {
            applicationId,
            collegeCourseId,
            priorityNumber: input.priorityNumber,
            isActive: true,
            createdBy: userId,
            updatedBy: userId,
          });

          newlyActivatedCourseIds.push(collegeCourseId);
        }
      }

      // Anything active before, not in the new desired set -> deactivate.
      for (const row of existing) {
        if (row.isActive && !desiredByCourse.has(row.collegeCourseId)) {
          await manager.update(
            ApplicantOption,
            { id: row.id },
            { isActive: false, updatedBy: userId },
          );
        }
      }

      return manager.find(ApplicantOption, {
        where: { applicationId },
        order: { priorityNumber: 'ASC' },
      });
    });

    // Index computation happens OUTSIDE the DB transaction: it's either
    // fire-and-forget onto the queue, or (in inline mode) awaited directly
    // — neither should hold the option-submission transaction open.
    const optionNeedingComputation = savedOptions.filter(
      (option) =>
        option.isActive &&
        newlyActivatedCourseIds.includes(option.collegeCourseId),
    );

    console.log(optionNeedingComputation);
    await this.triggerIndexComputation(optionNeedingComputation);

    return savedOptions.filter((option) => option.isActive);
  }

  async getOptionsWithStatus(application: Application, userId: string) {
    if ((application as any).userId !== userId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }

    const options = await this.applicantOptionRepo.find({
      where: { applicationId: application.id, isActive: true },
      order: { priorityNumber: 'ASC' },
    });

    const optionIds = options.map((option) => option.id);

    const indices = optionIds.length
      ? await this.applicantIndexRepo.findBy(
          optionIds.map((applicantOptionId) => ({ applicantOptionId })),
        )
      : [];

    // const indices = await this.applicantIndexRepo.find({
    //   where: { applicationId: application.id },
    // });

    const indexByOption = new Map(
      indices.map((item) => [item.applicantOptionId, item]),
    );

    return options.map((option) => ({
      ...option,
      index: indexByOption.get(option.id) ?? null,
    }));
  }

  private async triggerIndexComputation(
    // applicationId: string,
    // collegeCourseIds: string[],
    options: ApplicantOption[],
  ): Promise<void> {
    this.logger.log(
      `Queue: ${this.indexQueue ? 'connected' : 'NULL — falling back to inline'}`,
    );
    this.logger.log(`Mode: ${this.computationMode}`);

    if (options.length === 0) return;

    // Only compute for pairs that don't already have a fresh COMPUTED result
    // (e.g. reactivating a previously-active course shouldn't recompute).

    const existing = await this.applicantIndexRepo.findBy(
      options.map((option) => ({ applicantOptionId: option.id })),
    );

    console.log(existing);

    const alreadyComputed = new Set(
      existing
        .filter((index) => index.status === IndexComputationStatus.COMPUTED)
        .map((item) => item.applicantOptionId),
    );

    const pending = options.filter((item) => !alreadyComputed.has(item.id));

    if (pending.length === 0) return;

    if (this.computationMode === 'inline' || !this.indexQueue) {
      await Promise.all(
        pending.map((option) =>
          this.applicantIndexService.computeAndStore(
            option.id,
            option.applicationId,
            option.collegeCourseId,
          ),
        ),
      );
      return;
    }

    this.logger.log(`Adding ${pending.length} index computation jobs to queue`);
    await this.indexQueue.addBulk(
      pending.map((option) => ({
        name: 'compute-index',
        data: {
          applicantOptionId: option.id,
          applicationId: option.applicationId,
          collegeCourseId: option.collegeCourseId,
        },
        opts: { jobId: `${option.id}` }, // idempotent — dedupes if the student resubmits before the job runs
      })),
    );
    this.logger.log('Index computation jobs added successfully');
  }
  /**
   * Retrieves active options ordered by priority
   */
  async getApplicantOptions(applicationId: string): Promise<ApplicantOption[]> {
    return await this.dataSource.getRepository(ApplicantOption).find({
      where: { applicationId, isActive: true },
      order: { priorityNumber: 'ASC' },
      relations: [
        'collegeCourse',
        'collegeCourse.college',
        'collegeCourse.course',
      ],
    });
  }

  private async loadCollegeCourseRuleContext(
    collegeCourseId: string,
  ): Promise<CollegeCourseRuleContext> {
    const cc = await this.collegeCourseRepository.findOne({
      where: { id: collegeCourseId },
      relations: ['course'], // ADJUST if eligibilityRule/indexRule are elsewhere
    });
    if (!cc)
      throw new NotFoundException(
        `College course ${collegeCourseId} not found`,
      );
    return this.toRuleContext(cc);
  }

  private toRuleContext(cc: CollegeCourse): CollegeCourseRuleContext {
    // ADJUST: field names to match your real CollegeCourse/Course relation.
    // If eligibilityRule/indexRule live on the related Course entity rather
    // than CollegeCourse directly, pull them from `cc.course` instead.
    const anyCC = cc as any;
    return {
      id: cc.id,
      collegeId: anyCC.collegeId,
      courseId: anyCC.courseId,
      eligibilityRule: anyCC.eligibilityRule ?? anyCC.course?.eligibilityRule,
      indexRule: anyCC.indexRule ?? anyCC.course?.indexRule,
      courseSubject: anyCC.course.tieBreakerSubjectName,
      ruleSetVersion:
        anyCC.ruleSetVersion ?? anyCC.course?.ruleSetVersion ?? null,
    };
  }

  private assertApplicationEditable(application: Application): void {
    // ADJUST: replace with your real status/window check, e.g.:
    // if (application.status !== ApplicationStatus.REGISTRATION_OPEN) { ... }
    // if (new Date() > registrationWindow.closesAt) { ... }
    const status = application.status;
    if (status && status === ApplicationStatus.LOCKED) {
      throw new ForbiddenException(
        'Options can no longer be edited — registration is closed',
      );
    }
  }
}
