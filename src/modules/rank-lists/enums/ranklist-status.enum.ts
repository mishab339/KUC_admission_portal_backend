export enum RankListRunStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SUPERSEDED = 'superseded', // an older completed run for the same (collegeCourseId, roundNumber) after a regeneration
}