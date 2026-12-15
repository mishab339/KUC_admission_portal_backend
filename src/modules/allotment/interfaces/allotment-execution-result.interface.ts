import { RoundStatus } from "../entities/allotment-round.entity";

export interface AllotmentExecutionResult {
  roundId: string;
  roundNumber: number;
  totalAllotted: number;
  generalPhase: number;
  categoryPhase: number;
  status: RoundStatus;
  executedAt: Date;
}