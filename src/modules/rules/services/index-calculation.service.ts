import {CourseRuleType} from '@/modules/rules/validation/course-logic';
import { ContextEnricherService } from './context-enricher.service';
import { meetsCourseEligibilityRequirements } from '../validation/course-eligibility';
import { evaluateCourseRule } from '../validation/course-logic';
import { BadRequestException } from '@nestjs/common';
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
    const result = await this.evaluateOptionIndexMark(
      courseId,
      collegeId,
      context,
    );
    if (!result)
      throw new BadRequestException(
        'Student does not meet programme eligibility requirements',
      );
    return result;
  }

  async evaluateOptionIndexMark(
    courseId: string,
    collegeId: string,
    context: StudentEvaluationContext,
  ): Promise<OptionIndexMarkResult | null> {
    // 1. Fetch Course and College
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    const college = await this.collegeRepository.findOne({
      where: { id: collegeId },
      relations: { district: true },
    });

    if (!college) {
      throw new NotFoundException(`College with ID ${collegeId} not found`);
    }

    // 2. Fetch active global rules
    const activeRuleSets = await this.globalRuleSetRepository.find({
      where: { isActive: true },
      relations: { rules: true },
    });

    if (activeRuleSets.length !== 1)
      throw new BadRequestException(
        'Configure exactly one active admission rule set',
      );
    const [activeRuleSet] = activeRuleSets;

    return IndexCalculationService.evaluateLoadedOption(
      courseId,
      collegeId,
      course,
      college,
      activeRuleSet,
      context,
    );
  }

  static evaluateLoadedOption(
    courseId: string,
    collegeId: string,
    course: Course,
    college: College,
    activeRuleSet: GlobalRuleSet,
    context: StudentEvaluationContext,
    route: 'CAP' | 'COLLEGE' = 'CAP',
  ): OptionIndexMarkResult | null {
    if (college.isActive === false) {
      throw new BadRequestException('College is unavailable');
    }

    const globalRules = activeRuleSet.rules.filter(
      (globalRule) => globalRule.isActive,
    );

    if (
      !Number.isInteger(context.numberOfAppearance) ||
      context.numberOfAppearance < 1
    ) {
      throw new BadRequestException('Invalid examination attempt count');
    }

    if ((route === 'CAP' && !course.isInCap) || !course.isActive || !course.isAdmissionOpen) {
      throw new BadRequestException('Programme is unavailable for CAP');
    }

    if (
      globalRules.some(
        (globalRule) =>
          globalRule.ruleType === GlobalRuleType.RELAXATION &&
          !globalRule.condition,
      )
    ) {
      throw new BadRequestException('Missing relaxation condition');
    }

    const eligibilityContext =
      ContextEnricherService.buildEligibilityContext(context, globalRules);

    if (!meetsCourseEligibilityRequirements(course, eligibilityContext)) {
      return null;
    }
    return this.calculateIndexForAcademicContext(
      courseId,
      collegeId,
      course,
      college,
      globalRules,
      context,
    );
  }

  private static calculateIndexForAcademicContext(
    courseId: string,
    collegeId: string,
    course: Course,
    college: College,
    globalRules: GlobalRule[],
    context: StudentEvaluationContext,
  ): OptionIndexMarkResult {
    // 3. ENRICH CONTEXT with College metadata
    // This allows JsonLogic rules (like district weightage) to evaluate accurately
    const enrichedContext = {
      ...context,
      collegeId: college.id,
      collegeDistrict: college.districtId,
      collegeDistrictName:
        college.district?.districtName?.trim().toUpperCase() ?? null,
      hasScouts: Boolean(
        context.hasScouts && context.certificates?.RajyamudraOrNanmamudra,
      ),
      collegeCategory: college.collegeCategory,
      collegeType: college.collegeCategory,
      collegeTaluk: college.taluk?.trim().toUpperCase() || null,
      candidateTaluk: context.taluk?.trim().toUpperCase() || null,
      isHomeDistrict:
        context.districtId && college.districtId
          ? context.districtId === college.districtId
          : false,
    };

    // 4. Calculate base course mark using enriched context
    const baseMark = this.calculateBaseCourseMark(course, enrichedContext);

    const bonusResult = this.evaluateRulesWithMutualExclusion(
      globalRules.filter(
        (globalRule) => globalRule.ruleType === GlobalRuleType.BONUS,
      ),
      enrichedContext,
    );

    const weightageResult = this.evaluateRulesWithMutualExclusion(
      globalRules.filter(
        (globalRule) => globalRule.ruleType === GlobalRuleType.WEIGHTAGE,
      ),
      enrichedContext,
    );

    const deductionResult = this.evaluateDeductionRules(
      globalRules.filter(
        (globalRule) => globalRule.ruleType === GlobalRuleType.DEDUCTION,
      ),
      enrichedContext,
    );

    const rawIndexMark =
      baseMark +
      bonusResult.totalMarks +
      weightageResult.totalMarks -
      deductionResult.totalMarks;

    if (!Number.isFinite(rawIndexMark))
      throw new BadRequestException('Non-finite index result');
    const finalIndexMark = Number(Math.max(0, rawIndexMark).toFixed(10));

    return {
      courseId,
      collegeId,
      tieSubjectMark: course.tieBreakerSubjectName
        ? (context.subjectMarks[course.tieBreakerSubjectName] ?? null)
        : null,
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

  private static calculateBaseCourseMark(course: Course, context: any): number {
    return evaluateCourseRule(course.indexRule, context, CourseRuleType.INDEX) as number;
  }

  private static evaluateRulesWithMutualExclusion(
    rules: GlobalRule[],
    context: any,
  ) {
    const appliedRules: any[] = [];
    const standaloneRules: GlobalRule[] = [];
    const groupedRules: Record<string, GlobalRule[]> = Object.create(null);

    for (const rule of rules) {
      if (
        ['DISTRICT_WEIGHTAGE', 'WAYANAD_ST_WEIGHTAGE'].includes(rule.ruleKey) &&
        (!context.districtId || !context.collegeDistrict)
      )
        continue;
      if (
        rule.ruleKey === 'TALUK_WEIGHTAGE' &&
        (!context.candidateTaluk || !context.collegeTaluk)
      )
        continue;
      if (
        !rule.condition ||
        !Object.keys(rule.condition).length ||
        rule.marks == null ||
        Number(rule.marks) < 0 ||
        !Number.isFinite(Number(rule.marks))
      )
        throw new BadRequestException('Incomplete award rule: ' + rule.ruleKey);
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
        (firstRule, secondRule) =>
          secondRule.priority - firstRule.priority ||
          Number(secondRule.marks) - Number(firstRule.marks) ||
          firstRule.ruleKey.localeCompare(secondRule.ruleKey),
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

  private static evaluateDeductionRules(rules: GlobalRule[], context: any) {
    const appliedRules: any[] = [];
    for (const rule of rules) {
      if (!this.isConditionTrue(rule.condition, context)) continue;
      if (!rule.formula && rule.marks == null)
        throw new BadRequestException('Missing deduction amount');
      let deductionMark = 0;
      if (rule.formula) {
        deductionMark = jsonLogic.apply(rule.formula, context);
        if (!Number.isFinite(deductionMark) || deductionMark < 0)
          throw new BadRequestException('Invalid deduction formula');
      } else {
        deductionMark = Number(rule.marks);
        if (!Number.isFinite(deductionMark) || deductionMark < 0)
          throw new BadRequestException('Invalid deduction amount');
      }
      if (deductionMark > 0) {
        appliedRules.push({
          ruleKey: rule.ruleKey,
          label: rule.label,
          marks: deductionMark,
        });
      }
    }

    const totalMarks = appliedRules.reduce((sum, item) => sum + item.marks, 0);

    return { totalMarks, appliedRules };
  }
  private static isConditionTrue(
    condition: object | null,
    context: any,
  ): boolean {
    if (!condition || Object.keys(condition).length === 0) return true;
    try {
      return Boolean(jsonLogic.apply(condition, context));
    } catch (error) {
      throw new BadRequestException('Invalid global rule condition');
    }
  }
}
