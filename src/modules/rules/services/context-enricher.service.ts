import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as jsonLogic from 'json-logic-js';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';
import {
  GlobalRuleType,
  RelaxationType,
} from '@/modules/rules/enum/rule-type.enum';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';

import { evaluateRulesWithMutualExclusion } from './award-rules';

function calculateEligibilityBonus(
  context: StudentEvaluationContext,
  rules: GlobalRule[],
) {
  const permittedClaims = new Set<string>();
  if (context.hasNcc) {
    permittedClaims.add('SERVICE_BASE');
    if (context.certificates?.NCC_B) permittedClaims.add('NCC_B_CERT');
    if (context.certificates?.NCC_C) permittedClaims.add('NCC_C_CERT');
  }
  if (context.hasScouts && context.certificates?.RajyamudraOrNanmamudra) {
    permittedClaims.add('RAJYAMUDRA_NANMAMUDRA');
  }
  if (!permittedClaims.size) return 0;
  const eligibleRules = rules.filter(
    (rule) =>
      rule.isActive &&
      rule.ruleType === GlobalRuleType.BONUS &&
      permittedClaims.has(rule.ruleKey),
  );
  return evaluateRulesWithMutualExclusion(eligibleRules, context).totalMarks;
}

@Injectable()
export class ContextEnricherService {
  constructor(
    @InjectRepository(GlobalRuleSet)
    private readonly ruleSetRepository: Repository<GlobalRuleSet>,
  ) {}

  async getActiveRules(): Promise<GlobalRule[]> {
    const activeRuleSets = await this.ruleSetRepository.find({
      where: { isActive: true },
      relations: { rules: true },
    });

    const [ruleSet]=activeRuleSets; if (activeRuleSets.length!==1) throw new Error('No active admission rules configured');
    const rules = ruleSet.rules.filter((r) => r.isActive);
    if (
      rules.some(
        (r) => r.ruleType === GlobalRuleType.RELAXATION && !r.condition,
      )
    )
      throw new Error(
        'Missing relaxation condition. Upgrade the global rules before evaluating applicants.',
      );
    return rules;
  }

  async enrichForEligibility(
    context: StudentEvaluationContext,
  ): Promise<StudentEvaluationContext> {
    const rules = await this.getActiveRules();

    return ContextEnricherService.buildEligibilityContext(context, rules);
  }

  static buildEligibilityContext(
    context: StudentEvaluationContext,
    rules: GlobalRule[],
  ) {
    const relaxationRules = rules.filter(
      (rule) => rule.ruleType === GlobalRuleType.RELAXATION && rule.condition,
    );

    let percentRelaxation = 0;
    let passMinimumsRelaxed = false;

    for (const rule of relaxationRules) {
      let applies = false;
      try {
        applies = Boolean(jsonLogic.apply(rule.condition as object, context));
      } catch {
        throw new Error('Invalid relaxation rule: ' + rule.ruleKey);
      }

      if (!applies) continue;

      if (rule.relaxationType === RelaxationType.PERCENT_RELAXATION) {
        // Take the most generous relaxation if multiple rules match
        percentRelaxation = Math.max(
          percentRelaxation,
          rule.relaxationValue ?? 0,
        );
      }

      if (rule.relaxationType === RelaxationType.PASS_MINIMUM) {
        passMinimumsRelaxed = true;
      }
    }

    const eligibilityBonus = calculateEligibilityBonus(context, rules);
    if (!eligibilityBonus && !percentRelaxation && !passMinimumsRelaxed) {
      return context;
    }

    // Only eligibility uses this adjusted percentage. Ranking uses the original marks.
    const percentageWithBonus = eligibilityBonus
      ? ((context.totalMarksObtained + eligibilityBonus) * 100) / context.totalMaxMarks
      : context.aggregatePercent;
    const enrichedAggregate = passMinimumsRelaxed
      ? 100
      : Math.min(percentageWithBonus + percentRelaxation, 100);

    return {
      ...context,
      relaxedAggregatePercent: enrichedAggregate,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Bonus calculation — driven by BONUS GlobalRules, not hardcoded
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Calculates total bonus marks from active BONUS global rules.
   * Rules in the same mutualExclusionGroup are mutually exclusive —
   * only the highest-priority matching rule in each group applies.
   */
  async calculateBonus(context: StudentEvaluationContext): Promise<number> {
    const rules = await this.getActiveRules();

    const bonusRules = rules.filter(
      (r) => r.ruleType === GlobalRuleType.BONUS && r.isActive,
    );

    // Group by mutualExclusionGroup (null = stackable, always applied independently)
    const groups = new Map<string, GlobalRule[]>();
    const stackable: GlobalRule[] = [];

    for (const rule of bonusRules) {
      if (!rule.mutualExclusionGroup) {
        stackable.push(rule);
      } else {
        if (!groups.has(rule.mutualExclusionGroup)) {
          groups.set(rule.mutualExclusionGroup, []);
        }
        groups.get(rule.mutualExclusionGroup)!.push(rule);
      }
    }

    let total = 0;

    // Mutually exclusive groups — highest priority wins
    for (const [, groupRules] of groups) {
      const sorted = [...groupRules].sort((a, b) => b.priority - a.priority);
      for (const rule of sorted) {
        if (!rule.condition) {
          total += rule.marks ?? 0;
          break;
        }
        try {
          if (Boolean(jsonLogic.apply(rule.condition as object, context))) {
            total += rule.marks ?? 0;
            break;
          }
        } catch {
          // skip broken rule
        }
      }
    }

    // Stackable rules — apply all that match
    for (const rule of stackable) {
      if (!rule.condition) {
        total += rule.marks ?? 0;
        continue;
      }
      try {
        if (Boolean(jsonLogic.apply(rule.condition as object, context))) {
          total += rule.marks ?? 0;
        }
      } catch {
        // skip broken rule
      }
    }

    return total;
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Deduction calculation — driven by DEDUCTION GlobalRules
  // ─────────────────────────────────────────────────────────────────────────

  async calculateDeduction(context: StudentEvaluationContext): Promise<number> {
    const rules = await this.getActiveRules();

    const deductionRules = rules.filter(
      (r) => r.ruleType === GlobalRuleType.DEDUCTION && r.isActive && r.formula,
    );

    let total = 0;
    for (const rule of deductionRules) {
      try {
        const result = jsonLogic.apply(rule.formula as object, context);
        total += Number(result) || 0;
      } catch {
        // skip broken rule
      }
    }

    return total;
  }
}
