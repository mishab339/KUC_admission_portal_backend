import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as jsonLogic from 'json-logic-js';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';
import { GlobalRuleType, RelaxationType } from '@/modules/rules/enum/rule-type.enum';
import {
  StudentEvaluationContext,
} from '@/modules/applicant/interfaces/student-evaluation.interface';

const ACTIVE_RULES_CACHE_KEY = 'global:active_rules';
const RULES_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Enriches a raw StudentEvaluationContext by applying active RELAXATION
 * global rules before course eligibility is evaluated.
 *
 * The enriched context has `aggregatePercent` adjusted downward by the
 * applicable relaxation value, so course eligibilityRules that compare
 * against `aggregatePercent` automatically honour category-based relaxations
 * without any special coupling.
 *
 * Example:
 *   Raw context:      aggregatePercent = 58, category = 'SEBC'
 *   SEBC relaxation:  -5%
 *   Enriched context: aggregatePercent = 58  (unchanged — used for display)
 *                     relaxedAggregatePercent = 58 + 5 = 63  ← course rule sees this
 */
@Injectable()
export class ContextEnricherService {
  private readonly logger = new Logger(ContextEnricherService.name);

  constructor(
    @InjectRepository(GlobalRuleSet)
    private readonly ruleSetRepo: Repository<GlobalRuleSet>,

    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────
  //  Active rules — cached per TTL, invalidated when ruleset changes
  // ─────────────────────────────────────────────────────────────────────────

  async getActiveRules(): Promise<GlobalRule[]> {
    const cached = await this.cacheManager.get<GlobalRule[]>(ACTIVE_RULES_CACHE_KEY);
    if (cached) return cached;

    const ruleSet = await this.ruleSetRepo.findOne({
      where: { isActive: true },
      relations: { rules: true },
    });

    const rules = ruleSet?.rules.filter((r) => r.isActive) ?? [];
    await this.cacheManager.set(ACTIVE_RULES_CACHE_KEY, rules, RULES_TTL_MS);

    this.logger.log(
      `Loaded ${rules.length} active global rules (ruleSet: ${ruleSet?.admissionYear ?? 'none'})`,
    );

    return rules;
  }

  /** Call this whenever the active ruleset is saved/updated. */
  async invalidateRulesCache(): Promise<void> {
    await this.cacheManager.del(ACTIVE_RULES_CACHE_KEY);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Context enrichment — applies RELAXATION rules
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns an enriched copy of the context.
   * Course eligibilityRules should be evaluated against this, not the raw context.
   *
   * Key change: `aggregatePercent` is raised by the applicable relaxation so
   * a minimum-percent check like `{ ">=": [{ "var": "aggregatePercent" }, 60] }`
   * passes correctly for relaxed categories.
   */
  async enrichForEligibility(
    context: StudentEvaluationContext,
  ): Promise<StudentEvaluationContext> {
    const rules = await this.getActiveRules();

    const relaxationRules = rules.filter(
      (r) => r.ruleType === GlobalRuleType.RELAXATION && r.condition,
    );

    let percentRelaxation = 0;
    let passMinimumsRelaxed = false;

    for (const rule of relaxationRules) {
      let applies = false;
      try {
        applies = Boolean(jsonLogic.apply(rule.condition as object, context));
      } catch {
        continue;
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

    if (percentRelaxation === 0 && !passMinimumsRelaxed) {
      // Nothing to enrich — return original reference (no allocation)
      return context;
    }

    // Raise aggregatePercent by relaxation so min-percent checks pass correctly
    const enrichedAggregate = passMinimumsRelaxed
      ? 100 // exempt from all minimum checks
      : Math.min(context.aggregatePercent + percentRelaxation, 100);

    this.logger.debug(
      `Enriched context for ${context.applicationId}: ` +
        `aggregatePercent ${context.aggregatePercent} → ${enrichedAggregate} ` +
        `(relaxation=${percentRelaxation}%, passMin=${passMinimumsRelaxed})`,
    );

    return {
      ...context,
      aggregatePercent: enrichedAggregate,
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
