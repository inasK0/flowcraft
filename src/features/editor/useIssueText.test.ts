import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { validateNodeConfig } from '@/domain/validation';
import { NODE_KINDS } from '@/domain/workflow';
import '@/i18n';
import { node } from '@/test/graph';
import { useFieldLabel } from './useIssueText';

const label = () => renderHook(() => useFieldLabel()).result.current;

it('names a field the way the inspector does', () => {
  expect(label()('recipient')).toBe('Recipient');
  expect(label()('rules.1.value')).toBe('Rule 2 · Value');
  expect(label()('assignments.0.path')).toBe('Value 1 · Name');
});

it('has a label for every field that validation can report', () => {
  const broken = {
    start: { sampleInput: '{' },
    action: { url: '', response: '{', saveAs: '' },
    condition: { rules: [{ id: 'r', field: '', operator: 'equals', value: '' }] },
    notification: { recipient: '', message: '' },
    delay: { amount: 0 },
    data: { assignments: [{ id: 'a', path: '', value: '' }] },
    end: { result: '' },
  } as const;
  for (const kind of NODE_KINDS) {
    const problems = validateNodeConfig({ ...node('n', kind, broken[kind] as never), name: '' });
    expect(problems.length).toBeGreaterThan(1);
    for (const { field } of problems) {
      expect(label()(field!)).not.toMatch(/inspector|undefined|NaN/);
    }
  }
});
