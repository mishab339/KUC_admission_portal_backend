// modules/option-changes/enums/option-change.enum.ts

export enum OptionChangeStatus {
  DRAFT = 'DRAFT',           // Student is actively editing
  SUBMITTED = 'SUBMITTED',   // Submitted by student, locked for admin review/auto-approval
  APPROVED = 'APPROVED',     // Approved; live preferences updated
  REJECTED = 'REJECTED',     // Rejected by admin with reason
  CANCELLED = 'CANCELLED',   // Cancelled by student before submission
}

export enum OptionActionType {
  ADD = 'ADD',
  REMOVE = 'REMOVE',
  REORDER = 'REORDER',
}

// export enum OptionRequestStatus {
//   UNLOCKED = 'UNLOCKED', // Student is actively editing their live options table
//   SUBMITTED = 'SUBMITTED', // Student completed edits and locked options
//   APPROVED = 'APPROVED',   // Verified/Approved by admin (if approval needed)
// }

export enum OptionRequestStatus {
  PENDING_ADMIN_APPROVAL = 'PENDING_ADMIN_APPROVAL', // Waiting for admin to grant edit access
  UNLOCKED_FOR_EDIT = 'UNLOCKED_FOR_EDIT',           // Approved by admin; editing open
  REJECTED = 'REJECTED',                             // Rejected by admin with reason
  COMPLETED_AND_LOCKED = 'COMPLETED_AND_LOCKED',     // Student finished editing and locked choices
}