import { describe, expect, it } from 'vitest';
import type { Operator } from '@/domain/workflow';
import { evaluateCondition, evaluateRule } from './conditions';

const data = { total: 100, name: 'Lina', tags: ['vip'], note: '', address: { city: 'Aleppo' } };
const rule = (field: string, operator: Operator, value = '') => ({
  id: 'r',
  field,
  operator,
  value,
});

describe('evaluateRule', () => {
  it.each([
    ['total', 'equals', '100', true],
    ['total', 'notEquals', '100', false],
    ['total', 'greaterThan', '99.5', true],
    ['total', 'lessThan', '100', false],
    ['name', 'contains', 'LIN', true],
    ['tags', 'contains', 'vip', true],
    ['tags', 'contains', 'vi', false],
    ['address.city', 'equals', 'Aleppo', true],
    ['name', 'equals', '{{name}}', true],
    ['note', 'isEmpty', '', true],
    ['missing', 'isEmpty', '', true],
    ['missing', 'isNotEmpty', '', false],
  ] as const)('%s %s "%s" is %s', (field, operator, value, passed) => {
    expect(evaluateRule(rule(field, operator, value), data)).toEqual({ ok: true, passed });
  });

  it('fails on a missing field instead of treating it as false', () => {
    expect(evaluateRule(rule('missing', 'equals', '1'), data)).toMatchObject({
      failure: 'VARIABLE_NOT_FOUND',
    });
  });

  it('fails when a text is compared as a number', () => {
    expect(evaluateRule(rule('name', 'greaterThan', '1'), data)).toMatchObject({
      failure: 'NOT_A_NUMBER',
    });
  });

  it('does not expose inherited properties', () => {
    expect(evaluateRule(rule('constructor', 'isEmpty'), data)).toEqual({ ok: true, passed: true });
  });
});

it('combines rules with all / any', () => {
  const rules = [rule('total', 'equals', '100'), rule('name', 'equals', 'Omar')];
  expect(evaluateCondition({ match: 'all', rules }, data)).toMatchObject({ passed: false });
  expect(evaluateCondition({ match: 'any', rules }, data)).toMatchObject({
    passed: true,
    rules: [true, false],
  });
});
