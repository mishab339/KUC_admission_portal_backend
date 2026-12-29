import { BadRequestException, ConflictException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  ApplicantAcademic,
  AcademicLevel,
} from '@/modules/academics/entities/applicant-academic.entity';
import { ApplicantSubjectMark } from '@/modules/academics/entities/applicant-subject-mark.entity';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { calculateCurrentOptionIndices } from '@/modules/applicant-option/services/application-option-indices';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from '@/modules/applications/entities/applicant-document.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { lockApplication } from '@/modules/applications/services/application-state';
import {
  DocumentType,
  FileCategory,
} from '@/modules/files/enums/file-category.enum';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { CategoryRankListRun } from '@/modules/rank-lists/entities/category-rank-list-run.entity';
import { RankListRunStatus } from '@/modules/rank-lists/enums/rank-list-status.enum';
import { ApplicationCorrectionDto } from '../dto/correction-request.dto';
import { CorrectionRequest } from '../entities/correction-request.entity';
import { CorrectionRequestAttachments } from '../entities/correction-request-file.entity';
import {
  CorrectionRequestCategory,
  CorrectionMessageSenderType,
} from '../enums/correction-request.enum';

export async function supersedeAffectedRankings(
  manager: EntityManager,
  collegeCourseIds: string[],
) {
  if (!collegeCourseIds.length) return;
  const criteria = {
    collegeCourseId: In([...new Set(collegeCourseIds)]),
    status: In([RankListRunStatus.PENDING, RankListRunStatus.COMPLETED]),
  };
  const update = { status: RankListRunStatus.SUPERSEDED };
  await manager.update(GeneralRankListRun, criteria, update);
  await manager.update(CategoryRankListRun, criteria, update);
}

async function refreshApplicationRankings(
  manager: EntityManager,
  applicationId: string,
  recalculate: boolean,
) {
  const options = await manager.find(ApplicantOption, {
    where: { applicationId, isActive: true },
    relations: recalculate
      ? { collegeCourse: { course: true, college: { district: true } } }
      : {},
  });
  if (recalculate && options.length) {
    const indices = await calculateCurrentOptionIndices(
      manager,
      applicationId,
      options,
    );
    await manager.upsert(ApplicantIndex, indices, ['applicantOptionId']);
  }
  const affectedCollegeCourseIds = options.map(
    (option) => option.collegeCourseId,
  );
  await supersedeAffectedRankings(manager, affectedCollegeCourseIds);
  return affectedCollegeCourseIds;
}

async function correctMarks(
  manager: EntityManager,
  applicationId: string,
  corrections: NonNullable<ApplicationCorrectionDto['subjectMarks']>,
) {
  const academic = await manager.findOneOrFail(ApplicantAcademic, {
    where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    relations: { subjectMarks: { sectionSubject: { subject: true } } },
  });
  const changes: { sectionSubjectId: number; before: number; after: number }[] =
    [];
  for (const correction of corrections) {
    const mark = academic.subjectMarks.find(
      (row) => row.sectionSubjectId === correction.sectionSubjectId,
    );
    const obtained = correction.obtainedMarks;
    if (
      !mark ||
      !Number.isFinite(obtained) ||
      obtained < 0 ||
      obtained > mark.maxMarks
    )
      throw new BadRequestException(
        'Invalid subject or mark for this application',
      );
    if (mark.obtainedMarks === obtained) continue;
    changes.push({
      sectionSubjectId: mark.sectionSubjectId,
      before: mark.obtainedMarks,
      after: obtained,
    });
    mark.obtainedMarks = obtained;
    await manager.update(ApplicantSubjectMark, mark.id, {
      obtainedMarks: obtained,
    });
  }
  if (!changes.length) throw new BadRequestException('No marks changed');
  const qualifying = academic.subjectMarks.filter(
    (mark) => mark.sectionSubject.includeInQualifyingTotal,
  );
  const maximum = qualifying.reduce((sum, mark) => sum + mark.maxMarks, 0);
  if (maximum <= 0 || Math.abs(maximum - academic.totalMaxMark) > 0.001)
    throw new ConflictException(
      'Check the qualifying subjects before correcting marks',
    );
  const total = Number(
    qualifying.reduce((sum, mark) => sum + mark.obtainedMarks, 0).toFixed(2),
  );
  const english = academic.subjectMarks.find((mark) => {
    const subject = mark.sectionSubject.subject;
    return (subject.equivalentCode ?? subject.subjectCode) === 'ENG';
  });
  await manager.update(ApplicantAcademic, academic.id, {
    totalObtainedMark: total,
    percentage: Number(((total * 100) / maximum).toFixed(2)),
    normalizedEnglishMark: english
      ? Number(((english.obtainedMarks * 200) / english.maxMarks).toFixed(10))
      : null,
  });
  return {
    subjectMarks: changes,
    affectedCollegeCourseIds: await refreshApplicationRankings(
      manager,
      applicationId,
      true,
    ),
  };
}

async function correctProfile(
  manager: EntityManager,
  request: CorrectionRequest,
  values: NonNullable<ApplicationCorrectionDto['profile']>,
) {
  const { applicationId, category } = request;
  const personal = ['fullName', 'gender', 'dateOfBirth', 'guardianName'];
  const contact = [
    'email',
    'mobileNumber',
    'landPhone',
    'houseName',
    'street',
    'place',
    'postOffice',
    'pincode',
    'taluk',
  ];
  const allowed =
    category === CorrectionRequestCategory.PERSONAL_DETAILS
      ? personal
      : category === CorrectionRequestCategory.CONTACT_DETAILS
        ? contact
        : category === CorrectionRequestCategory.OTHER
          ? [...personal, ...contact]
          : [];
  const profile = await manager.findOneByOrFail(ApplicantProfile, {
    applicationId,
  });
  const changes: {
    field: string;
    before: string | Date | null;
    after: string;
  }[] = [];
  for (const field of Object.keys(values) as Array<keyof typeof values>) {
    const value = values[field];
    if (value === undefined) continue;
    if (!allowed.includes(field) || typeof value !== 'string' || !value.trim())
      throw new BadRequestException('Invalid correction field: ' + field);
    if (
      field === 'dateOfBirth' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        new Date(value).toISOString().slice(0, 10) !== value ||
        new Date(value) > new Date())
    )
      throw new BadRequestException('Invalid date of birth');
    const before = profile[field];
    if (String(before ?? '') === value.trim()) continue;
    changes.push({ field, before: before ?? null, after: value.trim() });
    Object.assign(profile, { [field]: value.trim() });
  }
  if (!changes.length)
    throw new BadRequestException('No profile values changed');
  await manager.save(ApplicantProfile, profile);
  const affectsRanking = changes.some((change) =>
    ['fullName', 'gender', 'dateOfBirth', 'taluk'].includes(change.field),
  );
  return {
    profile: changes,
    affectedCollegeCourseIds: affectsRanking
      ? await refreshApplicationRankings(
          manager,
          applicationId,
          changes.some((change) => change.field === 'taluk'),
        )
      : [],
  };
}

async function correctDocument(
  manager: EntityManager,
  request: CorrectionRequest,
  attachmentId: string,
  documentType: DocumentType,
) {
  const image = [DocumentType.PHOTO, DocumentType.SIGNATURE].includes(
    documentType,
  );
  const category = image
    ? CorrectionRequestCategory.PHOTO_SIGNATURE
    : CorrectionRequestCategory.CATEGORY_CERTIFICATE;
  if (request.category !== category)
    throw new BadRequestException(
      'Document does not match the request category',
    );
  const attachment = await manager.findOne(CorrectionRequestAttachments, {
    where: {
      id: attachmentId,
      message: {
        correctionRequestId: request.id,
        senderType: CorrectionMessageSenderType.STUDENT,
      },
    },
    relations: { file: true },
  });
  const file = attachment?.file;
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (!image) allowedTypes.push('application/pdf');
  if (
    !file ||
    file.category !== FileCategory.CORRECTION ||
    !allowedTypes.includes(file.fileType)
  )
    throw new BadRequestException(
      'Select a valid student attachment from this request',
    );
  const key = { applicationId: request.applicationId, documentType };
  const existing = await manager.findOneBy(ApplicantDocument, key);
  if (existing?.mediaFileId === file.id)
    throw new BadRequestException('Document unchanged');
  if (existing)
    await manager.update(ApplicantDocument, existing.id, {
      mediaFileId: file.id,
      status: DocumentVerificationStatus.PENDING,
      rejectionReason: () => 'NULL',
    });
  else
    await manager.insert(ApplicantDocument, {
      ...key,
      mediaFileId: file.id,
      status: DocumentVerificationStatus.PENDING,
    });
  return {
    documentType,
    before: existing?.mediaFileId ?? null,
    after: file.id,
  };
}

export async function applyApplicationCorrection(
  manager: EntityManager,
  request: CorrectionRequest,
  correction: ApplicationCorrectionDto,
) {
  await requireOpenAdmissions(manager);
  const application = await lockApplication(manager, {
    id: request.applicationId,
  });
  if (
    !application.isLocked ||
    !application.submittedAt ||
    application.isFrozen ||
    ![ApplicationStatus.SUBMITTED, ApplicationStatus.VERIFIED].includes(
      application.status,
    )
  )
    throw new ConflictException(
      'A submitted, unfrozen application is required',
    );
  const { subjectMarks, profile, attachmentId, documentType } = correction;
  if (
    [subjectMarks, profile, attachmentId || documentType].filter(Boolean)
      .length !== 1
  )
    throw new BadRequestException(
      'Supply one correction matching this request',
    );
  if (
    subjectMarks &&
    request.category === CorrectionRequestCategory.MARKS_CORRECTION
  )
    return correctMarks(manager, application.id, subjectMarks);
  if (profile) return correctProfile(manager, request, profile);
  if (attachmentId && documentType)
    return correctDocument(manager, request, attachmentId, documentType);
  throw new BadRequestException('Correction does not match this request');
}
