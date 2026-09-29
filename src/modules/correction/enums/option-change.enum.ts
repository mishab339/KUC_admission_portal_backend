
export enum OptionChangeStatus {
  DRAFT = 'DRAFT',           
  SUBMITTED = 'SUBMITTED',  
  APPROVED = 'APPROVED',     
  REJECTED = 'REJECTED',     
  CANCELLED = 'CANCELLED',
}

export enum OptionActionType {
  ADD = 'ADD',
  REMOVE = 'REMOVE',
  REORDER = 'REORDER',
}

export enum OptionRequestStatus {
  PENDING_ADMIN_APPROVAL = 'PENDING_ADMIN_APPROVAL', // Waiting for admin to grant edit access
  UNLOCKED_FOR_EDIT = 'UNLOCKED_FOR_EDIT',           // Approved by admin; editing open
  REJECTED = 'REJECTED',                             // Rejected by admin with reason
  COMPLETED_AND_LOCKED = 'COMPLETED_AND_LOCKED',     // Student finished editing and locked choices
}