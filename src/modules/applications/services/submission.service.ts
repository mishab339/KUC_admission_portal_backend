import { AcademicService } from '@/modules/academics/services/academic.service';
import { selectedApplicationCriteria } from './application-state';
import { validateReservation } from '@/modules/reservation/services/reservation-eligibility';
import {GlobalRuleSet} from '@/modules/rules/entities/global-rule-set.entity';
import {buildStudentEvaluationContext} from '@/modules/rules/context/student-evaluation-context';
import {IndexCalculationService} from '@/modules/rules/services/index-calculation.service';
import { isCurrentSayResult } from '@/modules/academics/services/say-examination';
import { calculateCurrentOptionIndices } from '@/modules/applicant-option/services/application-option-indices';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { Equals } from 'class-validator';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { FeeCategory } from '../enum/fee-category.enum';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '@/modules/applicant/entities/applicant-profile.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  ApplicantAcademic,
  AcademicLevel,
} from '@/modules/academics/entities/applicant-academic.entity';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from '../entities/applicant-document.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import {
  isEditableDraft,
  lockApplication,
  requireApplicationWindow,
  validateApplicantOptions,
  findApplicationWindow,
} from './application-state';

export class SubmitApplicationDto {
  @Equals(true)
  declarationAccepted!: boolean;
}

export function registrationCategory(reservation: ApplicantReservation) {
  const code = reservation.category.code;
  if (reservation.isPwbd) return FeeCategory.PWD;
  if (['SC', 'ST'].includes(code)) return FeeCategory.SC_ST;
  return code.startsWith('SEBC_') ? FeeCategory.SEBC : FeeCategory.GENERAL;
}

export async function checkOptions(
  manager: EntityManager,
  applicationId: string,
  refreshBeforeLock = false,
) {
  const options = await manager.find(ApplicantOption, {
    where: { applicationId, isActive: true },
    relations: {
      applicantIndex: true,
      ...(refreshBeforeLock
        ? { collegeCourse: { course: true, college: true } }
        : {}),
    },
    order: { priorityNumber: 'ASC' },
  });
  await validateApplicantOptions(manager, options);
  for (const option of options) {
    const index = option.applicantIndex;
    if (index?.status !== IndexComputationStatus.COMPUTED)
      throw new BadRequestException(
        'Index computation incomplete for preference ' + option.priorityNumber,
      );
    if (
      !index.isEligible ||
      index.totalIndex == null ||
      String(index.totalIndex).trim() === '' ||
      Number(index.totalIndex) < 0 ||
      !Number.isFinite(Number(index.totalIndex))
    )
      throw new BadRequestException(
        'Ineligible or invalid preference ' + option.priorityNumber,
      );
  }
  if (!refreshBeforeLock) return;

  // Read one consistent set of inputs for all preferences under the application lock.
  const academic = await manager.findOne(ApplicantAcademic, {
    where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    relations: {
      educationBoard: true,
      academicStream: true,
      subjectMarks: { sectionSubject: { subject: true, boardSection: { section: true } } },
    },
  });
  const reservation = await manager.findOne(ApplicantReservation, {
    where: { applicationId },
    relations: { category: true },
  });
  const profile = await manager.findOneBy(ApplicantProfile, { applicationId });
  const activeRuleSets = await manager.find(GlobalRuleSet, {
    where: { isActive: true },
    relations: { rules: true },
  });
  if (
    !academic ||
    !reservation?.category?.isActive ||
    !profile ||
    activeRuleSets.length !== 1
  )
    throw new BadRequestException(
      'Complete the applicant details and configure one active rule set',
    );
  const studentContext = buildStudentEvaluationContext(
    applicationId,
    academic,
    reservation,
    profile,
  );
  const refreshedIndices = options.map((option) => {
    const offering = option.collegeCourse;
    const result = IndexCalculationService.evaluateLoadedOption(
      offering.courseId,
      offering.collegeId,
      offering.course,
      offering.college,
      activeRuleSets[0],
      studentContext,
    );
    if (!result)
      throw new BadRequestException(
        'No longer eligible for preference ' + option.priorityNumber,
      );
    const {
      courseId,
      collegeId,
      finalIndexMark,
      tieSubjectMark,
      ...breakdown
    } = result;
    return {
      applicantOptionId: option.id,
      status: IndexComputationStatus.COMPUTED,
      isEligible: true,
      ineligibilityReason: null,
      errorMessage: null,
      attempts: 0,
      computedAt: new Date(),
      totalIndex: finalIndexMark.toFixed(10),
      subjectMark: tieSubjectMark?.toFixed(10) ?? null,
      breakdown,
    };
  });
  await manager.upsert(ApplicantIndex, refreshedIndices, ['applicantOptionId']);
}

@Injectable()
export class SubmissionService {
  constructor(private readonly db: DataSource, private readonly academics: AcademicService) {}

  private receipt(app: Application) {
    return {
      applicationNumber: app.applicationNumber,
      status: ApplicationStatus[app.status],
      submittedAt: app.submittedAt ?? null,
      isLocked: app.isLocked,
      isFrozen: app.isFrozen,
    };
  }

  private async inspect(
    manager: EntityManager,
    app: Application,
    window: SystemWindow | null,
  ) {
    const applicationId = app.id;
    const blockers: string[] = [];
    const profile = await manager.findOneBy(ApplicantProfile, {
      applicationId,
    });
    if (
      !profile ||
      ![SubmissionStatus.SUBMITTED, SubmissionStatus.LOCKED].includes(
        profile.submissionStatus,
      )
    )
      blockers.push('Complete personal details');
    const reservation = await manager.findOne(ApplicantReservation, {
      where: { applicationId },
      relations: { category: true },
    });
    if (reservation && profile) {
      try {
        await validateReservation(manager, applicationId, reservation);
      } catch (error) {
        if (!(error instanceof BadRequestException)) throw error;
        blockers.push(error.message);
      }
    }
    const feeCategory = reservation?.category?.isActive
      ? registrationCategory(reservation)
      : null;
    if (!feeCategory)
      blockers.push('Complete reservation details with an active category');
    const personalComplete = blockers.length === 0;
    const academicStart = blockers.length;
    const records = await manager.find(ApplicantAcademic, {
      where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
      relations: { subjectMarks: true },
    });
    if (
      records.length !== 1 ||
      !records[0].subjectMarks.length ||
      !(records[0].totalMaxMark > 0) ||
      records[0].totalObtainedMark == null
    )
    {
      blockers.push('Complete one qualifying academic record');
    } else {
      const academic = records[0];
      try {
        this.academics.validateQualifyingExamination(academic);
        await this.academics.validateAndCalculateAcademicMarks({
          ...academic,
          streamId: academic.streamId ?? 0,
        });
      } catch (error) {
        if (!(error instanceof BadRequestException || error instanceof NotFoundException)) throw error;
        blockers.push(error.message);
      }
    }
    if (window && records.length === 1 && records[0].isSayExamination) {
      if (window.key !== WindowType.SUPPLEMENTARY_REGISTRATION) {
        blockers.push('SAY candidates can submit only during supplementary registration');
      } else if (!isCurrentSayResult(records[0].passingMonthYear, window)) {
        blockers.push('Enter a valid SAY passing month for the current admission year');
      }
    }
    const academicComplete = blockers.length === academicStart;
    const documentStart = blockers.length;
    const documents = await manager.find(ApplicantDocument, {
      where: {
        applicationId,
        documentType: In([DocumentType.PHOTO, DocumentType.SIGNATURE]),
      },
    });
    for (const type of [DocumentType.PHOTO, DocumentType.SIGNATURE]) {
      if (
        !documents.some(
          (row) =>
            row.documentType === type &&
            row.mediaFileId &&
            row.status !== DocumentVerificationStatus.REJECTED,
        )
      )
        blockers.push('Upload a valid ' + type);
    }
    const documentsComplete = blockers.length === documentStart;
    const optionsStart = blockers.length;
    const optionsRequired = app.status !== ApplicationStatus.MANAGEMENT_DRAFT &&
      app.status !== ApplicationStatus.MANAGEMENT_SUBMITTED;
    try {
      if (optionsRequired) await checkOptions(manager, applicationId);
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error;
      blockers.push(error.message);
    }
    const optionsComplete = blockers.length === optionsStart;
    if (!app.isApplicationFeePaid)
      blockers.push('Registration payment has not been confirmed');
    if (app.isApplicationFeePaid && feeCategory !== app.feeCategory)
      blockers.push('Payment category requires reconciliation');
    return {
      blockers, feeCategory,
      progress: {
        personalComplete, academicComplete, documentsComplete, optionsRequired, optionsComplete,
        paymentComplete: app.isApplicationFeePaid && !!feeCategory && feeCategory === app.feeCategory,
      },
    };
  }

  readiness(userId: string, applicationId?: string) {
    return this.db.transaction(async (manager) => {
      const criteria = await selectedApplicationCriteria(manager, userId, applicationId);
      const app = await lockApplication(manager, criteria);
      const window = await findApplicationWindow(manager, app.status);
      const open = !!window;
      const { blockers, feeCategory, progress } = await this.inspect(manager, app, window);
      if (!open) blockers.push('Registration is closed');
      if (!isEditableDraft(app))
        blockers.push('Application is not an editable draft');
      return {
        ...this.receipt(app),
        progress,
        registrationOpen: open,
        registrationWindow: window?.key ?? null,
        canEdit: open && isEditableDraft(app),
        canSubmit: blockers.length === 0,
        blockers,
        feeCategory,
        feePaid: app.isApplicationFeePaid,
      };
    });
  }

  async submit(userId: string, dto: SubmitApplicationDto, applicationId?: string) {
    if (dto?.declarationAccepted !== true)
      throw new BadRequestException('Accept the declaration');
    return this.db.transaction(async (manager) => {
      const criteria = await selectedApplicationCriteria(manager, userId, applicationId);
      const app = await lockApplication(manager, criteria);
      if (
        (app.status === ApplicationStatus.SUBMITTED || app.status === ApplicationStatus.MANAGEMENT_SUBMITTED) &&
        app.submittedAt &&
        app.isLocked
      )
        return this.receipt(app);
      if (!isEditableDraft(app))
        throw new ConflictException('Application cannot be submitted');
      const window = await requireApplicationWindow(manager, app.status);
      const { blockers } = await this.inspect(manager, app, window);
      if (blockers.length)
        throw new ConflictException({
          message: 'Application incomplete',
          blockers,
        });
      const managementOnly = app.status === ApplicationStatus.MANAGEMENT_DRAFT;
      if (!managementOnly) await checkOptions(manager, app.id, true);
      await manager.update(
        ApplicantProfile,
        { applicationId: app.id },
        { submissionStatus: SubmissionStatus.LOCKED },
      );
      if ((await requireApplicationWindow(manager, app.status)).key !== window.key)
        throw new ConflictException('Registration window changed. Check submission readiness again.');
      app.status = managementOnly ? ApplicationStatus.MANAGEMENT_SUBMITTED : ApplicationStatus.SUBMITTED;
      app.currentStep = ApplicationSteps.COMPLETED;
      app.isLocked = true;
      app.submittedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
      await manager.save(Application, app);
      return this.receipt(app);
    });
  }
}
