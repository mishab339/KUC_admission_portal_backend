import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { Repository } from 'typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { OptionIndexMarkResult } from '@/modules/rules/interfaces/option-index-mark.interface';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import * as jsonLogic from 'json-logic-js';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';
import { GlobalRuleType } from '@/modules/rules/enum/rule-type.enum';

@Injectable()
export class IndexCalculationService {
  constructor(
    @InjectRepository(GlobalRuleSet)
    private readonly globalRuleSetRepository: Repository<GlobalRuleSet>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(College)
    private readonly collegeRepository: Repository<College>,
  ) {}

  /**
   * Calculates the index mark for a specific Course + College combination.
   */
  async calculateOptionIndexMark(
    courseId: string,
    collegeId: string,
    context: StudentEvaluationContext,
  ): Promise<OptionIndexMarkResult> {
    // 1. Fetch Course and College
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    const college = await this.collegeRepository.findOne({
      where: { id: collegeId },
    });

    if (!college) {
      throw new NotFoundException(`College with ID ${collegeId} not found`);
    }

    // 2. Fetch active global rules
    const activeRuleSet = await this.globalRuleSetRepository.findOne({
      where: { isActive: true },
      relations: { rules: true },
    });

    const globalRules = activeRuleSet?.rules?.filter((r) => r.isActive) || [];

    // 3. ENRICH CONTEXT with College metadata
    // This allows JsonLogic rules (like district weightage) to evaluate accurately
    const enrichedContext = {
      ...context,
      collegeId: college.id,
      collegeDistrict: college.districtId,
      collegeCategory: college.collegeCategory,
      isHomeDistrict:
        context.districtId && college.districtId
          ? context.districtId === college.districtId
          : false,
    };

    console.log(enrichedContext);
    // 4. Calculate base course mark using enriched context
    const baseMark = this.calculateBaseCourseMark(course, enrichedContext);

    const bonusResult = this.evaluateRulesWithMutualExclusion(
      globalRules.filter((r) => r.ruleType === GlobalRuleType.BONUS),
      enrichedContext,
    );

    const weightageResult = this.evaluateRulesWithMutualExclusion(
      globalRules.filter((r) => r.ruleType === GlobalRuleType.WEIGHTAGE),
      enrichedContext,
    );

    const deductionResult = this.evaluateDeductionRules(
      globalRules.filter((r) => r.ruleType === GlobalRuleType.DEDUCTION),
      enrichedContext,
    );

    const rawIndexMark =
      baseMark +
      bonusResult.totalMarks +
      weightageResult.totalMarks -
      deductionResult.totalMarks;

    const finalIndexMark = Math.max(0, Math.round(rawIndexMark * 100) / 100);

    return {
      courseId,
      collegeId,
      baseMark,
      totalBonus: bonusResult.totalMarks,
      totalWeightage: weightageResult.totalMarks,
      totalDeduction: deductionResult.totalMarks,
      finalIndexMark,
      breakdown: {
        appliedBonusRules: bonusResult.appliedRules,
        appliedWeightageRules: weightageResult.appliedRules,
        appliedDeductionRules: deductionResult.appliedRules,
      },
    };
  }

  private calculateBaseCourseMark(course: Course, context: any): number {
    if (course.indexRule) {
      try {
        console.log(course.indexRule);
        const result = Number(jsonLogic.apply(course.indexRule, context)) || 0;
        console.log(result);
        return result;
      } catch (error) {
        console.error(
          `Error calculating formula for course ${course.id}:`,
          error,
        );
      }

      // let score = context.totalMark;

      // if (
      //   course.coreSubjectKey &&
      //   context.subjectMarks[course.coreSubjectKey]
      // ) {
      //   score += context.subjectMarks[course.coreSubjectKey];
      // }
      // return score;
    }
    return Number(context.totalMark) || 0;
  }

  private evaluateRulesWithMutualExclusion(rules: GlobalRule[], context: any) {
    const appliedRules: any[] = [];
    const standaloneRules: GlobalRule[] = [];
    const groupedRules: Record<string, GlobalRule[]> = {};

    for (const rule of rules) {
      if (rule.mutualExclusionGroup) {
        if (!groupedRules[rule.mutualExclusionGroup]) {
          groupedRules[rule.mutualExclusionGroup] = [];
        }
        groupedRules[rule.mutualExclusionGroup].push(rule);
      } else {
        standaloneRules.push(rule);
      }
    }

    for (const rule of standaloneRules) {
      if (this.isConditionTrue(rule.condition, context)) {
        appliedRules.push({
          ruleKey: rule.ruleKey,
          label: rule.label,
          marks: Number(rule.marks) || 0,
        });
      }
    }

    for (const groupName of Object.keys(groupedRules)) {
      const sortedGroup = groupedRules[groupName].sort(
        (a, b) => b.priority - a.priority,
      );

      for (const rule of sortedGroup) {
        if (this.isConditionTrue(rule.condition, context)) {
          appliedRules.push({
            ruleKey: rule.ruleKey,
            label: rule.label,
            marks: Number(rule.marks) || 0,
          });
          break;
        }
      }
    }

    const totalMarks = appliedRules.reduce((sum, item) => sum + item.marks, 0);
    return { totalMarks, appliedRules };
  }

  private evaluateDeductionRules(rules: GlobalRule[], context: any) {
    const appliedRules: any[] = [];
    for (const rule of rules) {
      let deductionMark = 0;
      if (rule.formula) {
        try {
          deductionMark = Number(jsonLogic.apply(rule.formula, context)) || 0;
        } catch (error) {
          deductionMark = 0;
        }
      } else if (this.isConditionTrue(rule.condition, context)) {
        deductionMark = Number(rule.marks) || 0;
      }
      if (deductionMark > 0) {
        appliedRules.push({
          ruleKey: rule.ruleKey,
          label: rule.label,
          marks: deductionMark,
        });
      }
    }

    const totalMarks = appliedRules.reduce((sum, item) => sum + item.mark, 0);

    return { totalMarks, appliedRules };
  }
  private isConditionTrue(condition: object | null, context: any): boolean {
    if (!condition || Object.keys(condition).length === 0) return true;
    try {
      return Boolean(jsonLogic.apply(condition, context));
    } catch (error) {
      return false;
    }
  }
}
