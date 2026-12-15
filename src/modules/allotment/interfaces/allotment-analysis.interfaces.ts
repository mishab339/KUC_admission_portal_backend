import { RoundStatus, RoundType } from "../entities/allotment-round.entity";

export interface AllotmentAnalysis {
  roundId: string;
  roundNumber: number;
  roundType: RoundType;
  status: RoundStatus;
  totalAllotted: number;
  generalPhaseAllotted: number;
  categoryPhaseAllotted: number;
  trialRecords: number;
  productionRecords: number;
  unallocatedCandidates: number;
  comparisonWithTrial?: {
    trialTotal: number;
    productionTotal: number;
    difference: number;
  };
}