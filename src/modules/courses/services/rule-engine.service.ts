import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  EligibilityCondition,
  EligibilityRule,
} from '@/modules/courses/interfaces/eligibility.interface';
import { error } from 'console';
import { IndexCalculationRule } from '@/modules/courses/interfaces/index.interface';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  passedCondition: string[];
  failedCondition: string[];
}

export interface IndexResult {
  totalIndex: number;
  breakdown: {
    component: string;
    value: number;
    weight: number;
    weightedValue: number;
    normalized?: boolean;
  }[];
  maxPossible: number;
}

@Injectable()
export class RuleEngineService {
  private readonly logger = new Logger(RuleEngineService.name);

  /**
   * Validate applicant data against eligibility rules
   */
  validateEligibility(
    rule: EligibilityRule,
    applicantData: Record<string, any>,
  ): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      passedCondition: [],
      failedCondition: [],
    };

    try {
      const conditionResult = rule.conditions.map((condition) =>
        this.evaluateCondition(condition, applicantData),
      );

      if (rule.operator === 'AND') {
        result.isValid = conditionResult.every((r) => r.passed);
        conditionResult.forEach((r, idx) => {
          if (r.passed) {
            result.passedCondition.push(
              rule.conditions[idx].message || `conditions ${idx + 1} passed`,
            );
          } else {
            result.failedCondition.push(
              rule.conditions[idx].message || `conditions ${idx + 1} failed`,
            );
          }
        });
      } else if (rule.operator === 'OR') {
        result.isValid = conditionResult.some((r) => r.passed);
        if (!result.isValid) {
          result.errors.push('None of the alternative conditions not met');
        }
        conditionResult.forEach((r, idx) => {
          if (r.passed) {
            result.passedCondition.push(
              rule.conditions[idx].message || `Condition ${idx + 1} passed`,
            );
          }
        });
      }
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error validating eligibility: ${error.message}`);
      }
      result.isValid = false;
      result.errors.push('Errors processing eligibility rule');
    }
    return result;
  }
  private evaluateCondition(
    condition: EligibilityCondition,
    data: Record<any, string>,
  ): { passed: boolean; error?: string } {
    const value = this.getNestedValue(data, condition.field);

    if (value === undefined || value === null) {
      return {
        passed: false,
        error: `${condition.field} is missing from application data`,
      };
    }
    let passed = false;

    try {
      switch (condition.operator) {
        case '>':
          passed = Number(value) > Number(condition.value);
          break;
        case '<':
          passed = Number(value) < Number(condition.value);
          break;
        case '>=':
          passed = Number(value) >= Number(condition.value);
          break;
        case '<=':
          passed = Number(value) <= Number(condition.value);
          break;
        case '==':
          passed = value == condition.value;
          break;
        case '!=':
          passed = value != condition.value;
          break;
        case 'in':
          passed = Array.isArray(condition.value)
            ? condition.value.includes(value)
            : false;
          break;
        case 'not_in':
          passed = Array.isArray(condition.value)
            ? !condition.value.includes(value)
            : false;
          break;
        case 'contains':
          if (Array.isArray(value)) {
            passed = value.includes(condition.value);
          } else if (typeof value === 'string') {
            passed = value.includes(condition.value);
          }
          break;
        case 'between':
          if (Array.isArray(condition.value) && condition.value.length === 2) {
            const numValue = Number(value);
            passed =
              numValue >= condition.value[0] && numValue <= condition.value[1];
          }
          break;
        default:
          passed = false;
      }
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error Evaluating condition ${error.message}`);
      }
      return { passed: false, error: 'Error Evaluating Conditions' };
    }
    return {
      passed,
      error: passed ? undefined : condition.message || 'condition not met',
    };
  }
  /**
   * Calculate index based on calculation rules
   */
  calculateIndex(
    rule: IndexCalculationRule,
    applicantData: Record<string, any>,
  ): IndexResult {
    const result: IndexResult = {
      totalIndex: 0,
      breakdown: [],
      maxPossible: rule.maxIndex || 100,
    };

    try {
      let totalWeightedScore = 0;
      let totalWeight = 0;

      for (const component of rule.components) {
        const rawValue = this.getNestedValue(applicantData, component.field);

        if (
          (component.mandatory && rawValue === undefined) ||
          rawValue === null
        ) {
          throw new BadRequestException(
            `Missing required component: ${component.name}`,
          );
        }

        if (rawValue === undefined || rawValue === null) {
          continue;
        }

        let normalizedValue = Number(rawValue);
        if (component.normalizeFrom && component.normalizeTo) {
          normalizedValue =
            (normalizedValue / component.normalizeFrom) * component.normalizeTo;
        }

        const weightedValue = normalizedValue * component.weight;

        totalWeightedScore += weightedValue;
        totalWeight += component.weight;

        result.breakdown.push({
          component: component.name,
          value: Number(rawValue),
          weight: component.weight,
          weightedValue: weightedValue,
          normalized:
            component.normalizeFrom !== undefined &&
            component.normalizeTo !== undefined,
        });
      }
      result.totalIndex = totalWeightedScore;
      if (rule.maxIndex !== undefined) {
        result.totalIndex = Math.min(result.totalIndex, rule.maxIndex);
      }
      if (rule.minIndex !== undefined) {
        result.totalIndex = Math.max(result.totalIndex, rule.minIndex);
      }
      result.totalIndex = Math.round(result.totalIndex * 100) / 100;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error calculating index: ${error.message}`);
      }
      throw error;
    }
    return result;
  }
  getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  }

  /**
   * Validate rule structure
   */
  validateEligibilityRuleStructure(rule: EligibilityRule): {
    isValid: boolean;
    errors?: string[];
  } {
    const errors: string[] = [];
    if (!rule.type) {
      errors.push('Rule type is required');
    }
    if (!rule.conditions || !Array.isArray(rule.conditions)) {
      errors.push('condition must be an array');
    } else if (rule.conditions.length === 0) {
      errors.push('At least one condition is required');
    } else {
      rule.conditions.forEach((condition, idx) => {
        if (!condition.field) {
          errors.push(`Condition ${idx + 1}: field is required`);
        }
        if (!condition.operator) {
          errors.push(`conditions ${idx + 1}: operator is required`);
        }
        if (condition.value === undefined) {
          errors.push(`condition ${idx + 1}: value is required`);
        }
      });
    }
    if (rule.operator && !['OR', 'AND'].includes(rule.operator)) {
      errors.push('Operator must be AND or OR');
    }
    return {
      isValid: errors.length === 0,
      errors,
    };
  }
  /**
   * Validate index calculation rule structure
   */
  validateIndexRuleStructure(rule: IndexCalculationRule): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    if (!rule.type) {
      errors.push('Rule type is required');
    }
    if (!rule.components || !Array.isArray(rule.components)) {
      errors.push('Component must be an array');
    } else if (rule.components.length === 0) {
      errors.push('At least one component is required');
    } else {
      let totalWeight = 0;
      rule.components.forEach((component, idx) => {
        if (!component.name) {
          errors.push(`Component ${idx + 1}: name is required`);
        }
        if (!component.field) {
          errors.push(`component ${idx + 1}: field is required`);
        }
        if (component.weight === undefined) {
          errors.push(`component ${idx + 1}: weight is required`);
        } else {
          totalWeight += component.weight;
        }
      });
      if (rule.type === 'weighted' && Math.abs(totalWeight - 1.0) > 0.01) {
        errors.push(
          `Total weight should be 1.0(100%), current total: ${totalWeight} `,
        );
      }
    }
    return {
      isValid: errors.length === 0,
      errors,
    };
  }
  /**
   * Generate human-readable description from rules
   */
  generateEligibilityDescription(rule: EligibilityRule): string {
    const conditions = rule.conditions.map((c, idx) => {
      let desc = '';
      switch (c.operator) {
        case '>':
          desc = `${c.field} must be greater than ${c.value}`;
          break;
        case '<':
          desc = `${c.field} must be at least ${c.value}`;
          break;
        case '>=':
          desc = `${c.field} must be less than ${c.value}`;
          break;
        case '<=':
          desc = `${c.field} must be at most ${c.value}`;
          break;
        case '==':
          desc = `${c.field} must be ${c.value}`;
          break;
        case 'contains':
          desc = `${c.field} must contain ${c.value}`;
          break;
        case 'between':
          desc = `${c.field} must be between ${c.value[0]} and ${c.value[1]}`;
          break;
        default:
          desc = c.message || `Condition ${idx} + 1`;
      }
      return desc;
    });
    return conditions.join(rule.operator === 'AND' ? 'AND' : 'OR');
  }
  /**
   * Generate human-readable description from index rules
   */
  generateIndexDescription(rule: IndexCalculationRule): string {
    const components = rule.components.map((c) => {
      const percentage = (c.weight * 100).toFixed(0);
      return `${c.name} (${percentage}%)`;
    });
    return `Index calculated as ${components.join('+')}`;
  }
}

export const EXAMPLE_BSC_MATH_ELIGIBILITY: EligibilityRule = {
  type: 'combination',
  operator: 'AND',
  description: 'BSc Mathematics Eligibility',
  conditions: [
    {
      field: 'qualification',
      operator: '==',
      value: '12th',
      message: 'Must have completed 12th standard',
    },
    {
      field: '12th_percentage',
      operator: '>=',
      value: 60,
      message: 'Minimum 60% required in 12th',
    },
    {
      field: '12th_subjects',
      operator: 'contains',
      value: 'Mathematics',
      message: 'Mathematics must be a main subject in 12th',
    },
    {
      field: 'age',
      operator: 'between',
      value: [17, 25],
      message: 'Age must be between 17 and 25 years',
    },
  ],
};
