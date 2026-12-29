import { AllotmentRound } from "../entities/allotment-round.entity";
import { Allotment } from "../entities/allotment.gemini.entity";

export interface AllotmentDispatchJobData {
  roundId: string;
  actor: string;
  batchSize?: number;
}

export interface AllotmentBatchJobData {
  roundId: string;
  actor: string;
  batchIndex: number;
  totalBatches: number;
  itemIds: string[]; // e.g., applicantIds or collegeCourseIds in this batch
}

export interface AllotmentFinalizeJobData {
  roundId: string;
  actor: string;
}

export interface AllotmentQueryResult {
  total: number;
  limit: number;
  offset: number;
  data: Allotment[];
}

export interface PreparationStatus {
  vacanciesReady: boolean;
  ranklistsReady: boolean;
  vacancyError?: string;
  ranklistError?: string;
}

export interface ComparisonResult {
  trialRound: AllotmentRound | null;
  productionRound: AllotmentRound | null;
  trialTotal: number;
  productionTotal: number;
  improvements: number;
  regressions: number;
}

export interface AllotmentResetResult {
  deletedCount: number;
}

export interface AllotmentStatsResult {
  total: number;
  byStatus: Record<string, number>;
  byTrial: { trial: number; production: number };
}