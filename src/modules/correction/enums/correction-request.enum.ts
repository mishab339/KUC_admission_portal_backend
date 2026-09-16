export enum CorrectionRequestStatus {
  SUBMITTED = 'submitted',
  UNDER_REVIEW = 'under_review',
  FIXED = 'fixed',
  REJECTED = 'rejected',
  CLOSED = 'closed',
}

/**
 * Small state machine — enforced in CorrectionRequestService, not left as
 * a free-form status field. CLOSED is terminal (no further transitions).
 * FIXED/REJECTED can bounce back to UNDER_REVIEW if either side posts a
 * new message disputing the outcome, before an explicit CLOSED.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<
  CorrectionRequestStatus,
  CorrectionRequestStatus[]
> = {
  [CorrectionRequestStatus.SUBMITTED]: [CorrectionRequestStatus.UNDER_REVIEW],
  [CorrectionRequestStatus.UNDER_REVIEW]: [
    CorrectionRequestStatus.FIXED,
    CorrectionRequestStatus.REJECTED,
    CorrectionRequestStatus.CLOSED, // admin can close directly without a fixed/rejected verdict (e.g. duplicate/spam request)
  ],
  [CorrectionRequestStatus.FIXED]: [
    CorrectionRequestStatus.UNDER_REVIEW,
    CorrectionRequestStatus.CLOSED,
  ],
  [CorrectionRequestStatus.REJECTED]: [
    CorrectionRequestStatus.UNDER_REVIEW,
    CorrectionRequestStatus.CLOSED,
  ],
  [CorrectionRequestStatus.CLOSED]: [], // terminal
};

/** ADJUST: extend/rename to match the actual correctable fields in your system */
export enum CorrectionRequestCategory {
  PERSONAL_DETAILS = 'personal_details', // name, DOB, gender, etc.
  CATEGORY_CERTIFICATE = 'category_certificate', // SC/ST/SEBC/EWS certificate issues
  MARKS_CORRECTION = 'marks_correction',
  PHOTO_SIGNATURE = 'photo_signature',
  CONTACT_DETAILS = 'contact_details',
  OTHER = 'other',
}

export enum CorrectionMessageSenderType {
  STUDENT = 'student',
  ADMIN = 'admin',
}
