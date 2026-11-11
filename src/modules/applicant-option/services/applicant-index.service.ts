import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { Repository } from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { CollegeCourseRuleContext } from '@/modules/applicant-option/interfaces/college-course-rule.interface';
import { EvaluationService } from '@/modules/applicant-option/services/evaluation.service';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { Course } from '@/modules/courses/entities/course.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';

const MAX_ATTEMPTS = 5;

@Injectable()
export class ApplicantIndexService {
  private readonly logger = new Logger(ApplicantIndexService.name);

  constructor(
    @InjectRepository(ApplicantIndex)
    private readonly applicantIndexRepo: Repository<ApplicantIndex>,
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
    @InjectRepository(ApplicantOption)
    private readonly applicantOptionRepo: Repository<ApplicantOption>,

    private readonly applicantService: ApplicantService,
    private readonly evaluationService: EvaluationService,
    private readonly indexCalculationService: IndexCalculationService,
  ) {}

  // `   * Idempotent: safe to call repeatedly for the same (applicationId,`
  // `   * collegeCourseId) pair — e.g. retried by the queue worker after a`
  // `   * transient failure. Upserts via ON DUPLICATE KEY, so it never races`
  // `   * with itself even under concurrent workers picking the same job twice.`

  async computeAndStore(
    applicantOptionId: string,
    applicationId: string,
    collegeCourseId: string,
  ): Promise<ApplicantIndex> {
    // Defensive check: the option this index is FK'd to must actually exist.
    // Normally guaranteed by the caller (OptionService), but worth failing
    // loudly rather than inserting an orphaned row if that ever changes.
    const option = await this.applicantOptionRepo.findOne({
      where: { id: applicantOptionId },
    });

    if (!option)
      throw new NotFoundException(
        `Applicant option ${applicantOptionId} not found`,
      );
    // Mark as "computing" first so concurrent readers (e.g. a status-polling
    // endpoint) can distinguish "still pending in queue" from "worker is on it".
    await this.upsertStatus(
      applicantOptionId,
      // applicationId,
      // collegeCourseId,
      IndexComputationStatus.COMPUTING,
    );

    try {
      const profile =
        await this.applicantService.getApplicantEligibilityAndIndexingData(
          applicationId,
        );

      const ruleContext = await this.loadRuleContext(collegeCourseId);

      const eligibility = await this.evaluationService.checkCourseEligibility(
        ruleContext.courseId,
        profile,
      );
      
      if (!eligibility.isEligible) {
        return this.upsertResult(applicantOptionId, {
          status: IndexComputationStatus.COMPUTED,
          isEligible: false,
          ineligibilityReason:
            eligibility.reason ??
            'Candidate does not meet the eligibility criteria',
          totalIndex: null,
          subjectMark: null,
          breakdown: null,
          ruleSetVersion: ruleContext.ruleSetVersion ?? null,
        });
      }

      const { courseId, collegeId, finalIndexMark, ...indexResult } =
        await this.indexCalculationService.calculateOptionIndexMark(
          ruleContext.courseId,
          ruleContext.collegeId,
          profile,
        );

      const subjectMark = await this.getCourseSubjectMark(
        profile,
        ruleContext.courseSubject,
      );
      return this.upsertResult(applicantOptionId, {
        status: IndexComputationStatus.COMPUTED,
        isEligible: true,
        ineligibilityReason: null,
        totalIndex: finalIndexMark.toFixed(2),
        subjectMark: subjectMark !== null ? subjectMark.toFixed(2) : null,
        breakdown: indexResult,
        ruleSetVersion: ruleContext.ruleSetVersion ?? null,
      });
    } catch (error: any) {
      this.logger.error(
        `Index computation failed for application=${applicationId} collegeCourse=${collegeCourseId}: ${error?.message}`,
        error?.stack,
      );
      await this.markFailed(
        // applicationId,
        // collegeCourseId,
        applicantOptionId,
        error?.message ?? 'Unknown error',
      );
      throw error; // let BullMQ's retry/backoff handle it when queued
    }
  }
  async getStatusByOptionId(
    applicantOptionId: string,
  ): Promise<ApplicantIndex | null> {
    return this.applicantIndexRepo.findOne({ where: { applicantOptionId } });
  }

  async getStatus(
    applicantOptionId: string,
    // applicationId: string,
    // collegeCourseId: string,
  ): Promise<ApplicantIndex | null> {
    return this.applicantIndexRepo.findOne({
      where: { applicantOptionId },
    });
  }

  private async upsertStatus(
    applicantOptionId: string,
    // applicationId: string,
    // collegeCourseId: string,
    status: IndexComputationStatus,
  ): Promise<void> {
    await this.applicantIndexRepo.upsert(
      { applicantOptionId, status },
      {
        conflictPaths: ['applicantOptionId'],
        skipUpdateIfNoValuesChanged: false,
      },
    );
  }

  private async upsertResult(
    applicantOptionId: string,
    // applicationId: string,
    // collegeCourseId: string,
    fields: Partial<ApplicantIndex>,
  ): Promise<ApplicantIndex> {
    await this.applicantIndexRepo.upsert(
      {
        applicantOptionId,
        // applicationId,
        // collegeCourseId,
        ...fields,
        computedAt: new Date(),
      },
      { conflictPaths: ['applicantOptionId'] },
    );
    return this.applicantIndexRepo.findOneByOrFail({
      applicantOptionId,
      // applicationId,
      // collegeCourseId,
    });
  }

  private async markFailed(
    applicantOptionId: string,
    // applicationId: string,
    // collegeCourseId: string,
    errorMessage: string,
  ): Promise<void> {
    const existing = await this.applicantIndexRepo.findOne({
      where: { applicantOptionId },
    });
    const attempts = (existing?.attempts ?? 0) + 1;
    await this.applicantIndexRepo.upsert(
      {
        applicantOptionId,
        // applicationId,
        // collegeCourseId,
        status:
          attempts >= MAX_ATTEMPTS
            ? IndexComputationStatus.FAILED
            : IndexComputationStatus.PENDING,
        errorMessage,
        attempts,
      },
      { conflictPaths: ['applicantOptionId'] },
    );
  }

  private toRuleContext(cc: CollegeCourse): CollegeCourseRuleContext {
    // ADJUST: field names / relation path to match your real CollegeCourse ↔ Course shape
    const collegeCourse = cc as CollegeCourse;
    return {
      id: cc.id,
      collegeId: collegeCourse.collegeId,
      courseId: collegeCourse.courseId,
      eligibilityRule: collegeCourse.course?.eligibilityRule,
      indexRule: collegeCourse.course?.indexRule,
      courseSubject: collegeCourse.course?.tieBreakerSubjectName,
      //   ruleSetVersion: collegeCourse.ruleSetVersion ?? collegeCourse.course?.ruleSetVersion ?? null,
    };
  }

  private async loadRuleContext(
    collegeCourseId: string,
  ): Promise<CollegeCourseRuleContext> {
    const cc = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['course'],
    });
    if (!cc)
      throw new NotFoundException(
        `College course ${collegeCourseId} not found`,
      );
    return this.toRuleContext(cc);
  }

  private async getCourseSubjectMark(
    profile: StudentEvaluationContext,
    courseSubject: string | null,
  ): Promise<number | null> {
    // const course = await this.courseRepo.findOne({
    //   where: { id: courseId },
    //   select: ['tieBreakerSubjectName'],
    // });
    if (!courseSubject) {
      return null;
    }
    return profile.subjectMarks[courseSubject] ?? null;
  }
}
