import { calculateCurrentOptionIndices } from '@/modules/applicant-option/services/application-option-indices';
import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';
import {
  isEditableDraft,
  lockDraft,
  lockApplication,
  requireWindow,
  validateApplicantOptions,
} from '@/modules/applications/services/application-state';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import { OptionRequestStatus } from '@/modules/correction/enums/option-correction-request.enum';
import {
  ApplicantAcademic,
  AcademicLevel,
} from '@/modules/academics/entities/applicant-academic.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '@/modules/applicant/entities/applicant-profile.entity';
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

import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { FlatEligibleOptionsResponse } from '@/modules/applicant-option/interfaces/eligible-option-response.interfaces';
import { FlatEligibleOptionsFilterDto } from '@/modules/applicant-option/interfaces/eligible-option-filter.interface';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { getMaximumOptionsPerApplication } from '@/modules/applicant-option/constant/option.contant';
import { EvaluationService } from '@/modules/applicant-option/services/evaluation.service';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { ApplicantIndexService } from '@/modules/applicant-option/services/applicant-index.service';
import { InjectQueue } from '@nestjs/bullmq';
import {
  INDEX_COMPUTATION_MODE,
  INDEX_COMPUTATION_QUEUE,
} from '@/modules/indexMarks/constants/index-mark.constant';
import { IndexComputationMode } from '@/modules/indexMarks/types/index-mark.type';
import { Queue } from 'bullmq';

@Injectable()
export class ApplicantOptionService {
  private readonly logger = new Logger(ApplicantOptionService.name);

  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepository: Repository<CollegeCourse>,
    private readonly evaluationService: EvaluationService,
    private readonly applicantIndexService: ApplicantIndexService,

    @InjectDataSource()
    private readonly dataSource: DataSource,

    @InjectQueue(INDEX_COMPUTATION_QUEUE)
    private readonly indexQueue: Queue | null,

    @Optional()
    @Inject(INDEX_COMPUTATION_MODE)
    private readonly computationMode: IndexComputationMode = 'queued',
  ) {}

  async getApplicantOptionLimit() {
    return {
      maxOptions: await getMaximumOptionsPerApplication(
        this.dataSource.manager,
      ),
    };
  }
  async requireActiveOffering(courseId: string, collegeId: string) {
    if (
      !(await this.collegeCourseRepository.existsBy({
        courseId,
        collegeId,
        college: { isActive: true, isInCap: true },
        isActive: true,
      }))
    )
      throw new BadRequestException(
        'This college does not offer the selected programme',
      );
  }

  private async getActiveCourses(): Promise<Course[]> {
    const courses = await this.courseRepository.find({
      where: {
        isActive: true,
        isAdmissionOpen: true,
        isInCap: true,
        deletedAt: IsNull(),
      },
      select: {
        id: true,
        courseCode: true,
        courseName: true,
        eligibilityRule: true,
        metadata: true,
        eligibilityDescription: true,
      },
    });

    return courses;
  }

  async getFlatEligibleOptions(
    context: StudentEvaluationContext,
    filters?: FlatEligibleOptionsFilterDto,
  ): Promise<FlatEligibleOptionsResponse> {
    const empty: FlatEligibleOptionsResponse = {
      eligibleCourses: [],
      offeredColleges: [],
      collegeCourseMappings: [],
    };

    const [allCourses, eligibilityContext] = await Promise.all([
      this.getActiveCourses(),
      this.evaluationService.prepareCourseEligibilityContext(context),
    ]);
    let eligibleCourses = allCourses.filter((course) =>
      this.evaluationService.evaluateCourseEligibility(
        course,
        context,
        eligibilityContext,
      ),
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
      college: { isActive: true, isInCap: true },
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
    correction = false,
  ): Promise<ApplicantOption[]> {
    const applicationId = application.id;
    if (application.userId !== userId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }

    const computationRequestId = randomUUID();
    const savedOptions = await this.dataSource.transaction(async (manager) => {
      const current = correction
        ? await lockApplication(manager, { id: applicationId })
        : await lockDraft(manager, applicationId);
      if ([ApplicationStatus.MANAGEMENT_DRAFT, ApplicationStatus.MANAGEMENT_SUBMITTED].includes(current.status))
        throw new ForbiddenException('Management-only applications cannot enter CAP preferences');
      if (current.userId !== userId) throw new ForbiddenException();
      if (correction) {
        await requireWindow(manager, WindowType.OPTION_EDIT);
        const ticket = await manager.findOne(OptionChangeRequest, {
          where: {
            applicationId,
            status: OptionRequestStatus.UNLOCKED_FOR_EDIT,
          },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !ticket?.approvedBy ||
          !ticket.approvedAt ||
          current.isFrozen ||
          !current.isLocked ||
          !current.submittedAt ||
          current.status !== ApplicationStatus.SUBMITTED
        )
          throw new ForbiddenException('No approved option edit session');
      } else {
        const profile = await manager.findOneBy(ApplicantProfile, {
          applicationId,
        });
        const academic = await manager.findOneBy(ApplicantAcademic, {
          applicationId,
          levelType: AcademicLevel.HIGHER_SECONDARY,
        });
        if (
          profile?.submissionStatus !== SubmissionStatus.SUBMITTED ||
          !academic?.totalMaxMark ||
          !(await manager.existsBy(ApplicantReservation, { applicationId }))
        )
          throw new BadRequestException(
            'Complete personal, reservation and academic details first',
          );
      }
      await validateApplicantOptions(manager, dto.options);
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
        } else {
          await manager.insert(ApplicantOption, {
            applicationId,
            collegeCourseId,
            priorityNumber: input.priorityNumber,
            isActive: true,
            createdBy: userId,
            updatedBy: userId,
          });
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

      const activeOptions = await manager.find(ApplicantOption, {
        where: { applicationId, isActive: true },
      });
      if (activeOptions.length) {
        await manager.update(
          ApplicantIndex,
          { applicantOptionId: In(activeOptions.map((option) => option.id)) },
          {
            status: IndexComputationStatus.PENDING,
            isEligible: false,
            totalIndex: null,
            subjectMark: null,
            breakdown: null,
            computedAt: null,
            errorMessage: null,
            ineligibilityReason: null,
          },
        );
      }
      return manager.find(ApplicantOption, {
        where: { applicationId },
        order: { priorityNumber: 'ASC' },
      });
    });

    // Retry missing computations even when the submitted choices did not change.
    await this.triggerIndexComputation(
      savedOptions.filter((option) => option.isActive),
      computationRequestId,
    );

    return savedOptions.filter((option) => option.isActive);
  }

  async getOptionsWithStatus(application: Application, userId: string) {
    if ((application as any).userId !== userId) {
      throw new ForbiddenException(
        'You do not have access to this application',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const currentApplication = await lockApplication(manager, {
        id: application.id,
      });
      const editable = isEditableDraft(currentApplication);
      const options = await manager.find(ApplicantOption, {
        where: { applicationId: application.id, isActive: true },
        order: { priorityNumber: 'ASC' },
        relations: {
          applicantIndex: true,
          ...(editable
            ? { collegeCourse: { course: true, college: { district: true } } }
            : {}),
        },
      });
      // Polling a pending job must not start another calculation or rewrite locked results.
      if (
        editable &&
        options.length &&
        options.every(
          (option) =>
            option.applicantIndex?.status === IndexComputationStatus.COMPUTED,
        )
      ) {
        await validateApplicantOptions(manager, options);
        const currentIndices = await calculateCurrentOptionIndices(
          manager,
          application.id,
          options,
        );
        const changedIndices = currentIndices.filter(
          (currentIndex, position) => {
            const previousIndex = options[position].applicantIndex;
            return (
              previousIndex.isEligible !== currentIndex.isEligible ||
              previousIndex.totalIndex !== currentIndex.totalIndex ||
              previousIndex.subjectMark !== currentIndex.subjectMark ||
              !isDeepStrictEqual(
                previousIndex.breakdown,
                currentIndex.breakdown,
              )
            );
          },
        );
        if (changedIndices.length) {
          await manager.upsert(ApplicantIndex, changedIndices, [
            'applicantOptionId',
          ]);
          for (const option of options) {
            const refreshed = changedIndices.find(
              (index) => index.applicantOptionId === option.id,
            );
            if (refreshed) Object.assign(option.applicantIndex, refreshed);
          }
        }
      }
      return options.map(({ collegeCourse, applicantIndex, ...option }) => ({
        ...option,
        index: applicantIndex ?? null,
      }));
    });
  }

  private async triggerIndexComputation(
    // applicationId: string,
    // collegeCourseIds: string[],
    options: ApplicantOption[],
    computationRequestId: string,
  ): Promise<void> {
    this.logger.log(
      `Queue: ${this.indexQueue ? 'connected' : 'NULL — falling back to inline'}`,
    );
    this.logger.log(`Mode: ${this.computationMode}`);

    if (options.length === 0) return;

    const pending = options;

    if (this.computationMode === 'inline' || !this.indexQueue) {
      await Promise.all(
        pending.map((option) =>
          this.applicantIndexService.computeAndStore(
            option.id,
            option.applicationId,
            option.collegeCourseId,
            computationRequestId,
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
          computationRequestId,
          applicantOptionId: option.id,
          applicationId: option.applicationId,
          collegeCourseId: option.collegeCourseId,
        },
        opts: {
          jobId: option.id + '-' + computationRequestId,
          attempts: 5,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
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
}
