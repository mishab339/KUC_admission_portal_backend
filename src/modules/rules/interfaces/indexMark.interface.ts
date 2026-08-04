export interface IndexCalculationResult {
  normalizedScore: number;
  relevantSubjectMarks: number;
  maxRelevantMarks: number;
  bonusNccNss: number;
  bonusSports: number;
  bonusExService: number;
  bonusDistrict: number;
  totalBonus: number;
  penaltyGapYear: number;
  penaltyAttempts: number;
  totalPenalty: number;
  finalIndexMark: number;
}