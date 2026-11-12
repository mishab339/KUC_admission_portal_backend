import { Course } from '@/modules/courses/entities/course.entity';
import { StudentAcademicProfileDto } from '@/modules/applicant/dto/academic-upload.dto';
import { IndexCalculationResult } from '@/modules/rules/interfaces/indexMark.interface';

// ============================================================================
// 1. CALCULATION BREAKDOWN RESULT INTERFACE
// ============================================================================

export class IndexRuleService {
  private getNormalizedTotal(profile: StudentAcademicProfileDto): number {
    if (profile.board === 'CBSE' || profile.board === 'CISCE') {
      // Normalize total marks to 1200
      return (profile.totalMarksObtained / profile.totalMaxMarks) * 1200;
    }
    return profile.totalMarksObtained; // Kerala HSE standard is 1200
  }

  private calculateBonusAndPenalties(
    profile: StudentAcademicProfileDto,
    isSameDistrictCollege: boolean,
  ) {
    let bonusNccNss = 0;

    // 1. Bonus Marks
    if (profile.nssOrNccOrSpc) bonusNccNss += 15;
    if (profile.nccCertType === 'B') bonusNccNss += 5;
    if (profile.nccCertType === 'C') bonusNccNss += 10;
    if (profile.isExServiceDependent) bonusNccNss += 15;

    // District Weightage
    const bonusExService = profile.isExServiceDependent ? 15 : 0;
    const bonusDistrict = isSameDistrictCollege ? 10 : 0;
    const bonusSports = 0; // Expand here if sports certificates exist in profile

    const totalBonus =
      bonusNccNss + bonusExService + bonusDistrict + bonusSports;
    // 2. Deduction for Subsequent Attempts
    let penaltyAttempts = 0;
    if (profile.yearAttempts > 1) {
      const attemptsLoss = (profile.yearAttempts - 1) * 10;
      penaltyAttempts = Math.min(attemptsLoss, 25); // Max deduction 25
    }

    const penaltyGapYear = 0; // Expand here if gap-year penalty logic is needed
    const totalPenalty = penaltyAttempts + penaltyGapYear;
    return {
      bonusNccNss,
      bonusSports,
      bonusExService,
      bonusDistrict,
      totalBonus,
      penaltyGapYear,
      penaltyAttempts,
      totalPenalty,
    };
  }

  // 2. Calculate Index Mark
  calculateIndexMark(
    profile: StudentAcademicProfileDto,
    course: Course,
    isSameDistrictCollege: boolean,
  ): IndexCalculationResult {
    const normalizedScore = this.getNormalizedTotal(profile);
    const { indexRule } = course;

    let relevantSubjectMarks = 0;
    let maxRelevantMarks = 0;

    // Board-specific multiplier handling for CBSE/CISCE subject addition
    const isStandardizedBoard =
      profile.board === 'CBSE' || profile.board === 'CISCE';

    // A. Direct Subject Addition (e.g., Total + Maths Marks)
    // if (indexRule.directSubjectAddition) {
    //   indexRule.directSubjectAddition.forEach((subName) => {
    //     const sub = profile.subjects.find(
    //       (s) => s.subjectName.toLowerCase() === subName.toLowerCase(),
    //     );
    //     if (sub) {
    //       relevantSubjectMarks += isStandardizedBoard
    //         ? (sub.marksObtained / sub.maxMarks) * 200
    //         : sub.marksObtained;
    //       maxRelevantMarks += isStandardizedBoard ? 200 : sub.maxMarks;
    //     }
    //   });
    // }

    // B. Complex Weightage Rules
    // if (indexRule.weightages?.length) {
    //   let weightageSum = 0;

    //   for (const rule of indexRule.weightages) {
    //     const sub = profile.subjects.find(
    //       (s) => s.subjectName.toLowerCase() === rule.subject.toLowerCase(),
    //     );
    //     if (sub) {
    //       if (rule.type === 'PERCENTAGE') {
    //         weightageSum += sub.marksObtained * rule.value;
    //       } else if (rule.type === 'MULTIPLIER') {
    //         weightageSum += isStandardizedBoard
    //           ? (sub.marksObtained / sub.maxMarks) * 100 * (rule.value * 2)
    //           : sub.marksObtained * rule.value;
    //       } else if (rule.type === 'FLAT') {
    //         weightageSum += rule.value;
    //       }
    //     }
    //   }

    //   // Apply cap if defined (e.g., max 75 for Commerce subjects)
    //   if (
    //     indexRule.maxWeightageLimit &&
    //     weightageSum > indexRule.maxWeightageLimit
    //   ) {
    //     weightageSum = indexRule.maxWeightageLimit;
    //   }

    //   relevantSubjectMarks += weightageSum;
    // }

    // C. General Bonus and Penalties (NSS, NCC, Attempt deductions, District bonus)
    const breakdown = this.calculateBonusAndPenalties(
      profile,
      isSameDistrictCollege,
    );

    const finalIndexMark =
      normalizedScore +
      relevantSubjectMarks +
      breakdown.totalBonus -
      breakdown.totalPenalty;
    // Final Initial Index Mark
    return {
      normalizedScore: Number(normalizedScore.toFixed(4)),
      relevantSubjectMarks: Number(relevantSubjectMarks.toFixed(4)),
      maxRelevantMarks: Number(maxRelevantMarks.toFixed(2)),
      bonusNccNss: breakdown.bonusNccNss,
      bonusSports: breakdown.bonusSports,
      bonusExService: breakdown.bonusExService,
      bonusDistrict: breakdown.bonusDistrict,
      totalBonus: breakdown.totalBonus,
      penaltyGapYear: breakdown.penaltyGapYear,
      penaltyAttempts: breakdown.penaltyAttempts,
      totalPenalty: breakdown.totalPenalty,
      finalIndexMark: Number(finalIndexMark.toFixed(4)),
    };
  }
}
