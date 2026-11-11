export enum IndexComputationStatus {
  PENDING = 'pending', // option submitted, worker hasn't picked it up yet
  COMPUTING = 'computing', // claimed by a worker, in progress
  COMPUTED = 'computed', // success — totalIndex/subjectMark/breakdown are valid
  FAILED = 'failed', // rule engine threw, or candidate ineligible
}