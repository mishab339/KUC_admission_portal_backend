import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import {
  ApplicantAcademic,
  AcademicLevel,
} from '@/modules/academics/entities/applicant-academic.entity';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import {
  ApplicantReservation,
  getEligibleCategoryCode,
} from '@/modules/reservation/entities/applicant-reservation.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from '../entities/applicant-document.entity';

export async function loadApplicationDocuments(
  manager: EntityManager,
  applicationId: string,
) {
  const profile = await manager.findOne(ApplicantProfile, {
    where: { applicationId },
    relations: { district: true, state: true },
  });
  const reservation = await manager.findOne(ApplicantReservation, {
    where: { applicationId },
    relations: { category: true, religion: true, caste: true, nominee: true },
  });
  const academic = await manager.findOne(ApplicantAcademic, {
    where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    relations: {
      educationBoard: true,
      academicStream: true,
      subjectMarks: {
        sectionSubject: { subject: true, boardSection: { section: true } },
      },
    },
  });
  const documents = await manager.find(ApplicantDocument, {
    where: {
      applicationId,
      documentType: In([DocumentType.PHOTO, DocumentType.SIGNATURE]),
    },
    relations: { mediaFile: true },
  });
  const uploads = [DocumentType.PHOTO, DocumentType.SIGNATURE].map((type) => {
    const document = documents.find((item) => item.documentType === type);
    return {
      type,
      status: document?.mediaFile ? document.status : 'MISSING',
      ready:
        !!document?.mediaFile &&
        document.status !== DocumentVerificationStatus.REJECTED,
    };
  });
  const category = reservation?.category
    ? getEligibleCategoryCode(reservation, profile?.isKeralite)
    : undefined;
  const checklist = buildDocumentChecklist(
    category,
    reservation,
    academic?.educationBoard?.requiresRecognitionCertificate,
  );
  return {
    profile,
    academic,
    reservation,
    category,
    documents,
    uploads,
    checklist,
  };
}

export function buildDocumentChecklist(
  category: string | undefined,
  claims: ApplicantReservation | null,
  recognitionRequired?: boolean,
) {
  const items = [
    {
      code: 'APPLICATION',
      label: 'Printout of the completed online application',
    },
    {
      code: 'REGISTRATION_RECEIPT',
      label: 'Registration fee receipt with transaction ID',
    },
    { code: 'MARK_LIST', label: 'Original qualifying examination mark lists' },
    { code: 'BIRTH_DATE', label: 'Proof of date of birth' },
    {
      code: 'TRANSFER',
      label: 'Transfer certificate from the last institution attended',
    },
    { code: 'CONDUCT', label: 'Course and conduct certificate' },
    { code: 'NATIVITY', label: 'Proof of nativity' },
    {
      code: 'IDENTITY',
      label: 'Match the applicant to the uploaded photograph',
    },
  ];
  if (recognitionRequired)
    items.push({
      code: 'RECOGNITION',
      label:
        'Kannur University recognition certificate or college-confirmed exemption',
    });
  if (
    (category && category !== 'GENERAL' && category !== 'EWS') ||
    (!claims?.isCategoryClaimRejected &&
      (claims?.isOec || claims?.isEligibleForCommunityReservation))
  )
    items.push({
      code: 'COMMUNITY',
      label: 'Original community or caste certificate',
    });
  if (category === 'SEBC' || category?.startsWith('SEBC_'))
    items.push({ code: 'NON_CREAMY', label: 'Non-creamy layer certificate' });
  if (claims?.isEws)
    items.push({
      code: 'EWS',
      label:
        'EWS proof: AAY or PHH category certificate, or income and assets certificate',
    });
  if (claims?.isPwbd)
    items.push({
      code: 'PWBD',
      label: 'Disability certificate for the PwBD claim',
    });
  if (claims?.hasNcc)
    items.push({
      code: 'NCC',
      label: 'Original NCC certificate and applicable attendance proof',
    });
  if (claims?.hasNss)
    items.push({ code: 'NSS', label: 'Original NSS certificate' });
  if (claims?.hasSpc)
    items.push({ code: 'SPC', label: 'Student Police Cadet certificate' });
  if (claims?.hasScouts)
    items.push({ code: 'SCOUTS', label: 'Scouts and Guides certificate' });
  if (claims?.hasRajyamudraOrNanmamudra)
    items.push({
      code: 'AWARD',
      label: 'Rajyamudra or Nanmamudra certificate',
    });
  if (claims?.isExServiceDependent)
    items.push({ code: 'SERVICE', label: 'Ex-service and dependency proof' });
  if (claims?.isSportsQuota)
    items.push({
      code: 'SPORTS',
      label: 'Original sports participation or achievement certificates',
    });
  if (claims?.nomineeTypeId || claims?.legacyNomineeTypeId != null)
    items.push({ code: 'NOMINATION', label: claims.nominee?.documentRequired || 'Proof of nomination' });
  return items;
}

export const admissionReminders = [
  'Bring a printout of the university fee receipt with the transaction ID when paid.',
  'Bring original certificates supporting any grace marks and every other claim.',
  'Submit the printout to the college. Do not send a hard copy to the university.',
];

type ApplicationDocuments = Awaited<
  ReturnType<typeof loadApplicationDocuments>
>;
export function requireCompleteDocuments(
  data: ApplicationDocuments,
): asserts data is ApplicationDocuments & {
  profile: ApplicantProfile;
  category: string;
  academic: ApplicantAcademic;
  reservation: ApplicantReservation;
} {
  if (
    !data.profile ||
    !data.category ||
    !data.academic?.educationBoard ||
    !data.academic.subjectMarks.length ||
    data.uploads.some((upload) => !upload.ready)
  )
    throw new BadRequestException(
      'Complete the profile, reservation, qualifying marks, photograph and signature first',
    );
}
