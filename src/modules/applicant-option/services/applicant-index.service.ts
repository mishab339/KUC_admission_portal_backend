import { mapIndexResultToFields } from '../mappers/applicant-index.mapper';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { Repository } from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';

const MAX_ATTEMPTS = 5;

@Injectable()
export class ApplicantIndexService {
  private readonly logger = new Logger(ApplicantIndexService.name);

  constructor(
    @InjectRepository(ApplicantIndex)
    private readonly applicantIndexRepo: Repository<ApplicantIndex>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    @InjectRepository(ApplicantOption)
    private readonly applicantOptionRepo: Repository<ApplicantOption>,

    private readonly applicantService: ApplicantService,
    private readonly indexCalculationService: IndexCalculationService,
  ) {}

  async computeAndStore(
    applicantOptionId: string,
    applicationId: string,
    collegeCourseId: string,
    computationRequestId: string,
  ): Promise<ApplicantIndex | null> {
    if (!computationRequestId) return null;
    // Defensive check: the option this index is FK'd to must actually exist.
    // Normally guaranteed by the caller (OptionService), but worth failing
    // loudly rather than inserting an orphaned row if that ever changes.
    const option = await this.applicantOptionRepo.findOne({
      where: {
        id: applicantOptionId,
        applicationId,
        collegeCourseId,
        isActive: true,
      },
    });

    if (!option) return null;
    const currentRequest = { applicantOptionId, computationRequestId };
    const computation = await this.applicantIndexRepo.update(currentRequest, {
      status: IndexComputationStatus.COMPUTING,
    });
    if (!computation.affected) return null;
    try {
      const profile =
        await this.applicantService.getApplicantEligibilityAndIndexingData(
          applicationId,
        );

      const offering = await this.collegeCourseRepo.findOne({
        where: { id: collegeCourseId, isActive: true },
      });
      if (!offering) throw new NotFoundException('College course unavailable');

      const calculatedIndex =
        await this.indexCalculationService.evaluateOptionIndexMark(
          offering.courseId,
          offering.collegeId,
          profile,
        );
      return await this.storeCurrentResult(currentRequest, {
        ...mapIndexResultToFields(calculatedIndex),
        ruleSetVersion: null,
      });
    } catch (error: any) {
      this.logger.error(
        `Index computation failed for application=${applicationId} collegeCourse=${collegeCourseId}: ${error?.message}`,
        error?.stack,
      );
      const existing = await this.applicantIndexRepo.findOneBy(currentRequest);
      if (existing) {
        const attempts = existing.attempts + 1;
        await this.applicantIndexRepo.update(currentRequest, {
          attempts,
          errorMessage: error?.message ?? 'Unknown error',
          status:
            attempts >= MAX_ATTEMPTS
              ? IndexComputationStatus.FAILED
              : IndexComputationStatus.PENDING,
        });
      }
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

  private async storeCurrentResult(
    currentRequest: { applicantOptionId: string; computationRequestId: string },
    fields: Partial<ApplicantIndex>,
  ) {
    // A resubmission replaces the request ID. A late worker must not overwrite newer marks.
    const updated = await this.applicantIndexRepo.update(currentRequest, {
      ...fields,
      computationRequestId: null,
      computedAt: new Date(),
      errorMessage: null,
    });
    if (!updated.affected) return null;
    return this.applicantIndexRepo.findOneBy({
      applicantOptionId: currentRequest.applicantOptionId,
    });
  }
}
