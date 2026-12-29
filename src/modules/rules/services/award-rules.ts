import { BadRequestException } from '@nestjs/common';
import * as jsonLogic from 'json-logic-js';
import { GlobalRule } from '../entities/global-rule.entity';

import type { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import type { AppliedRuleDetail } from '@/modules/indexMarks/interfaces/index-mark.interface';

type AwardContext = StudentEvaluationContext & {
  collegeDistrict?: number | null;
  candidateTaluk?: string | null;
  collegeTaluk?: string | null;
};

export function evaluateRulesWithMutualExclusion(
  rules: GlobalRule[],
  context: AwardContext,
) {
  const appliedRules: AppliedRuleDetail[] = [];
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
    if (isConditionTrue(rule.condition, context)) {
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
      if (isConditionTrue(rule.condition, context)) {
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

export function isConditionTrue(
  condition: object | null,
  context: AwardContext,
): boolean {
  if (!condition || Object.keys(condition).length === 0) return true;
  try {
    return Boolean(jsonLogic.apply(condition, context));
  } catch (error) {
    throw new BadRequestException('Invalid global rule condition');
  }
}
