import type { JsonObject, JsonValue } from '@/lib/json';
import { getPath } from '@/lib/path';
import { renderTemplate, toText } from '@/domain/template';
import type { ConditionRule, NodeConfig } from '@/domain/workflow';

export type RuleResult =
  | { ok: true; passed: boolean }
  | { ok: false; failure: 'VARIABLE_NOT_FOUND' | 'NOT_A_NUMBER'; path: string };

function isEmpty(value: JsonValue | undefined): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'object' && Object.keys(value).length === 0;
}

function toNumber(value: JsonValue): number | null {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function evaluateRule(rule: ConditionRule, data: JsonObject): RuleResult {
  const actual = getPath(data, rule.field);
  if (rule.operator === 'isEmpty') return { ok: true, passed: isEmpty(actual) };
  if (rule.operator === 'isNotEmpty') return { ok: true, passed: !isEmpty(actual) };

  if (actual === undefined) return { ok: false, failure: 'VARIABLE_NOT_FOUND', path: rule.field };
  const rendered = renderTemplate(rule.value, data);
  if (!rendered.ok) return { ok: false, failure: 'VARIABLE_NOT_FOUND', path: rendered.missing };
  const expected = rendered.text;

  switch (rule.operator) {
    // Form values are text, so equality compares text: 100 equals "100" and true equals "true".
    case 'equals':
      return { ok: true, passed: toText(actual) === expected };
    case 'notEquals':
      return { ok: true, passed: toText(actual) !== expected };
    case 'contains':
      return {
        ok: true,
        passed: Array.isArray(actual)
          ? actual.some((item) => toText(item) === expected)
          : toText(actual).toLowerCase().includes(expected.toLowerCase()),
      };
    case 'greaterThan':
    case 'lessThan': {
      const left = toNumber(actual);
      const right = toNumber(expected);
      if (left === null || right === null) {
        return { ok: false, failure: 'NOT_A_NUMBER', path: rule.field };
      }
      return { ok: true, passed: rule.operator === 'greaterThan' ? left > right : left < right };
    }
  }
}

/** Evaluates every rule, even after the result is known, so the log can explain each one. */
export function evaluateCondition(
  config: NodeConfig<'condition'>,
  data: JsonObject,
): { ok: true; passed: boolean; rules: boolean[] } | Extract<RuleResult, { ok: false }> {
  const rules: boolean[] = [];
  for (const rule of config.rules) {
    const result = evaluateRule(rule, data);
    if (!result.ok) return result;
    rules.push(result.passed);
  }
  const passed = config.match === 'all' ? rules.every(Boolean) : rules.some(Boolean);
  return { ok: true, passed, rules };
}
