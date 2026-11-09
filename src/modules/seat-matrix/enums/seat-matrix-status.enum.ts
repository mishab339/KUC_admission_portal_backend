// export enum SeatMatrixStatus {
//   DRAFT = 'draft',         // Generated but not yet reviewed
//   PUBLISHED = 'published', // Reviewed and published — visible, allotment can start
//   LOCKED = 'locked',       // Allotment in progress — no edits allowed
//   SUPERSEDED = 'superseded', // Replaced by a newer matrix for the same course+round+year
// }

export enum SeatMatrixStatus {
  DRAFT = 'DRAFT',
  APPROVED = 'APPROVED',
  PUBLISHED = 'PUBLISHED',
  LOCKED = 'LOCKED',
}