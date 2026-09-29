export enum CorrectionRequestStatus {
  SUBMITTED = 'submitted',
  UNDER_REVIEW = 'under_review',
  FIXED = 'fixed',
  REJECTED = 'rejected',
  CLOSED = 'closed',
}

export const ALLOWED_STATUS_TRANSITIONS: Record<
  CorrectionRequestStatus,
  CorrectionRequestStatus[]
> = {
  [CorrectionRequestStatus.SUBMITTED]: [CorrectionRequestStatus.UNDER_REVIEW],
  [CorrectionRequestStatus.UNDER_REVIEW]: [
    CorrectionRequestStatus.FIXED,
    CorrectionRequestStatus.REJECTED,
    CorrectionRequestStatus.CLOSED],
  [CorrectionRequestStatus.FIXED]: [
    CorrectionRequestStatus.UNDER_REVIEW,
    CorrectionRequestStatus.CLOSED,
  ],
  [CorrectionRequestStatus.REJECTED]: [
    CorrectionRequestStatus.UNDER_REVIEW,
    CorrectionRequestStatus.CLOSED,
  ],
  [CorrectionRequestStatus.CLOSED]: [], 
};

export enum CorrectionRequestCategory {
  PERSONAL_DETAILS = 'personal_details',
  CATEGORY_CERTIFICATE = 'category_certificate',
  MARKS_CORRECTION = 'marks_correction',
  PHOTO_SIGNATURE = 'photo_signature',
  CONTACT_DETAILS = 'contact_details',
  OTHER = 'other',
}

export enum CorrectionMessageSenderType {
  STUDENT = 'student',
  ADMIN = 'admin',
}
