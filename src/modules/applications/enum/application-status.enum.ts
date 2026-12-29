export enum ApplicationStatus {
  DRAFT, // Still filling out forms
  SUBMITTED, // Final submission done, payment pending/complete
  VERIFIED, // Approved by section staff
  REJECTED, // Issue with documents
  ALLOTTED, // Seat assigned
  ADMITTED, // Process complete
  CORRECTION_MODE,
  LOCKED,
  MANAGEMENT_DRAFT,
  MANAGEMENT_SUBMITTED,
}
