import { BadRequestException } from '@nestjs/common';
import * as logic from 'json-logic-js';

import type { Course } from '@/modules/courses/entities/course.entity';
import type { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';

export enum CourseRuleType {
  ELIGIBILITY = 'ELIGIBILITY',
  INDEX = 'INDEX',
}

type CourseRuleConfiguration = Pick<
  Course,
  | 'isInCap'
  | 'isActive'
  | 'isAdmissionOpen'
  | 'eligibilityRule'
  | 'indexRule'
  | 'tieBreakerSubjectName'
>;

const expectedTypes = {
  [CourseRuleType.ELIGIBILITY]: 'boolean',
  [CourseRuleType.INDEX]: 'number',
} as const;
const maximumCachedRules = 500;
const validatedRules = new Set<string>();

type ValueType = 'number' | 'boolean' | 'string' | 'list';
const fieldTypes = new Map<string, ValueType>([
  ['stream', 'string'],
  ['category', 'string'],
  ['board', 'string'],
  ['hasCostumeDesignSpecialization', 'boolean'],
  ['subjectsStudied', 'list'],
  ['optionalSubject', 'list'],
  ['isPwbd', 'boolean'],
  ['totalMarksObtained', 'number'],
  ['totalMaxMarks', 'number'],
  ['aggregatePercent', 'number'],
  ['relaxedAggregatePercent', 'number'],
  ['commerceSubjectCount', 'number'],
  ['numberOfAppearance', 'number'],
]);

function invalid(reason: string): never {
  throw new BadRequestException('Invalid course rule: ' + reason);
}

// Validate every branch, including branches that JSON Logic would skip.
export function validateRule(
  rule: unknown,
  ruleType: CourseRuleType,
  subjectCodes = new Set<string>(),
) {
  const expectedType = expectedTypes[ruleType];
  if (!expectedType) invalid('unknown rule type');
  let expressionCount = 0;

  function getExpressionType(node: unknown, depth: number): ValueType {
    if (++expressionCount > 500 || depth > 24) {
      invalid('expression too complex');
    }
    if (typeof node === 'number' && Number.isFinite(node)) return 'number';
    if (typeof node === 'string') return 'string';
    if (typeof node === 'boolean') return 'boolean';
    if (
      Array.isArray(node) &&
      node.length <= 100 &&
      node.every((item) => typeof item === 'string')
    )
      return 'list';
    if (
      !node ||
      typeof node !== 'object' ||
      Array.isArray(node) ||
      Object.keys(node).length !== 1
    ) {
      invalid('expected one operator');
    }

    const [operator] = Object.keys(node);
    const value = (node as Record<string, unknown>)[operator];
    const operands: unknown[] = Array.isArray(value) ? value : [value];

    if (operator === 'var') {
      const [variableName, defaultValue] = operands;
      if (typeof variableName !== 'string' || operands.length > 2) {
        invalid('variable');
      }

      if (
        ruleType === CourseRuleType.INDEX &&
        variableName === 'relaxedAggregatePercent'
      ) {
        invalid('relaxedAggregatePercent is only allowed in eligibility rules');
      }

      let variableType = fieldTypes.get(variableName);

      const subjectMark =
        /^(?:subjectMarks|additionalLanguageMarks)\.([A-Z][A-Z0-9_]{0,19})$/.exec(
          variableName,
        );

      if (subjectMark) {
        subjectCodes.add(subjectMark[1]);
        variableType = 'number';
      }

      if (!variableType) invalid('unknown variable ' + variableName);

      if (
        operands.length === 2 &&
        getExpressionType(defaultValue, depth + 1) !== variableType
      ) {
        invalid('invalid default for ' + variableName);
      }

      return variableType;
    }

    const operandTypes = operands.map((operand: unknown) =>
      getExpressionType(operand, depth + 1),
    );

    const resultType = getOperatorResultType(operator, operandTypes);

    if (operator === 'in' && !Array.isArray(operands[1])) {
      const [subjectCode, subjectList] = operands;
      if (
        !subjectList ||
        typeof subjectList !== 'object' ||
        !('var' in subjectList) ||
        (subjectList.var !== 'subjectsStudied' &&
          subjectList.var !== 'optionalSubject') ||
        typeof subjectCode !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,19}$/.test(subjectCode)
      ) {
        invalid('expected subject code');
      }
      subjectCodes.add(subjectCode);
    }
    return resultType;
  }

  if (getExpressionType(rule, 0) !== expectedType)
    invalid('expected ' + expectedType);
}

function getOperatorResultType(
  operator: string,
  operandTypes: ValueType[],
): ValueType {
  const [firstType, secondType] = operandTypes;
  const operandCount = operandTypes.length;
  const allNumbers = operandTypes.every((type) => type === 'number');

  if (operator === 'if') {
    const [conditionType, trueBranchType, falseBranchType] = operandTypes;
    if (
      operandCount === 3 &&
      conditionType === 'boolean' &&
      trueBranchType === falseBranchType
    ) {
      return trueBranchType;
    }
  }

  if (operator === 'and' || operator === 'or') {
    if (operandCount > 0 && operandTypes.every((type) => type === 'boolean'))
      return 'boolean';
  }

  if (operator === '!' && operandCount === 1 && firstType === 'boolean')
    return 'boolean';

  if (operandCount === 2) {
    if (operator === 'in' && firstType === 'string' && secondType === 'list')
      return 'boolean';

    if (
      ['==', '===', '!=', '!=='].includes(operator) &&
      firstType === secondType &&
      firstType !== 'list'
    )
      return 'boolean';

    if (['>=', '>', '<=', '<'].includes(operator) && allNumbers)
      return 'boolean';

    if (['-', '/'].includes(operator) && allNumbers) return 'number';
  }

  if (
    ['+', '*', 'min', 'max'].includes(operator) &&
    operandCount >= 2 &&
    allNumbers
  )
    return 'number';

  return invalid('unsupported operator or operands for ' + operator);
}

export function validateCourseRules(
  course: CourseRuleConfiguration,
): Set<string> {
  const subjectCodes = new Set<string>();
  if (
    !course.isInCap ||
    course.isAdmissionOpen === false ||
    course.isActive === false
  )
    return subjectCodes;

  validateRule(
    course.eligibilityRule,
    CourseRuleType.ELIGIBILITY,
    subjectCodes,
  );
  validateRule(course.indexRule, CourseRuleType.INDEX, subjectCodes);

  if (course.tieBreakerSubjectName)
    subjectCodes.add(course.tieBreakerSubjectName);

  return subjectCodes;
}

// Only cache successful structural checks. Never cache student data or results.
function validateRuleOnce(rule: unknown, ruleType: CourseRuleType) {
  let cacheKey: string;
  try {
    cacheKey = JSON.stringify([ruleType, rule], (key, value: unknown) => {
      if (
        value == null ||
        (typeof value === 'number' && !Number.isFinite(value)) ||
        ['function', 'symbol', 'bigint'].includes(typeof value)
      ) {
        invalid('invalid JSON value');
      }
      return value;
    });
  } catch {
    invalid('invalid JSON expression');
  }

  if (validatedRules.has(cacheKey)) return;
  validateRule(rule, ruleType);
  if (cacheKey.length > 32768) return;
  if (validatedRules.size >= maximumCachedRules) validatedRules.clear();
  validatedRules.add(cacheKey);
}

export function evaluateCourseRule(
  rule: unknown,
  context: StudentEvaluationContext,
  ruleType: CourseRuleType,
): number | boolean {
  validateRuleOnce(rule, ruleType);
  const expectedType = expectedTypes[ruleType];

  // Only check inputs in branches that JSON Logic will actually use.
  function checkRequiredInputs(node: unknown): void {
    if (!node || typeof node !== 'object') return;

    if (Array.isArray(node)) {
      node.forEach(checkRequiredInputs);
      return;
    }

    if ('var' in node) {
      const variableName = Array.isArray(node.var) ? node.var[0] : node.var;
      const value = logic.apply(node as logic.RulesLogic, context);
      if (
        value == null ||
        (typeof value === 'number' && !Number.isFinite(value))
      ) {
        invalid('missing input ' + variableName);
      }

      return;
    }

    if ('and' in node || 'or' in node) {
      const operands = 'and' in node ? node.and : node.or;

      for (const operand of Array.isArray(operands) ? operands : [operands]) {
        checkRequiredInputs(operand);
        const matches = Boolean(logic.apply(operand, context));
        if ('and' in node && !matches) break;
        if ('or' in node && matches) break;
      }
      return;
    }

    if ('if' in node) {
      if (!Array.isArray(node.if)) invalid('invalid condition');
      const [condition, whenTrue, whenFalse] = node.if;
      checkRequiredInputs(condition);
      checkRequiredInputs(
        logic.apply(condition, context) ? whenTrue : whenFalse,
      );
      return;
    }

    Object.values(node).forEach(checkRequiredInputs);
  }

  checkRequiredInputs(rule);
  const value = logic.apply(rule as logic.RulesLogic, context);

  if (
    typeof value !== expectedType ||
    (expectedType === 'number' && (!Number.isFinite(value) || value < 0))
  ) {
    invalid('invalid ' + expectedType + ' result');
  }

  return value;
}
