import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  EligibilityCondition,
  EligibilityRule,
} from '../interfaces/eligibility.interface';
import { error } from 'console';
import { IndexCalculationRule } from '../interfaces/index.interface';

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
    value: string;
    weight: string;
    weightedValue: string;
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
      this.logger.error(`Error validating eligibility: ${error.message}`);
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
      this.logger.error(`Error Evaluating condition ${error.message}`);
      return { passed: false, error: 'Error Evaluating Conditions' };
    }
    return {
      passed,
      error: passed ? undefined : condition.message || 'condition not met',
    };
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
        if (rule.operator && !['OR', 'AND'].includes(condition.operator)) {
          errors.push('Operator must be AND or OR');
        }
      });
    }
    return {
      isValid: errors.length === 0,
      errors,
    };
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
