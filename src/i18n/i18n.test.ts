import { describe, expect, it } from 'vitest';
import { ar } from './ar';
import { en } from './en';
import { createFormatters } from './format';
import { i18n } from './index';

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );
const placeholders = (text: string) =>
  [...text.matchAll(/\{\{(\w+)/g)].map((match) => match[1]!).sort();

describe('Arabic translation', () => {
  const english = new Map(flatten(en));
  const arabic = new Map(flatten(ar));

  it('translates every key', () => {
    expect([...english.keys()].filter((key) => !arabic.get(key))).toEqual([]);
  });

  it('uses the same placeholders, except where a plural form spells the number out', () => {
    const different = [...english].filter(
      ([key, text]) =>
        !key.endsWith('_one') &&
        placeholders(text).join() !== placeholders(arabic.get(key) ?? '').join(),
    );
    expect(different).toEqual([]);
  });

  it('uses the right plural form', () => {
    const t = i18n.getFixedT('ar');
    expect([0, 1, 2, 3, 11, 100].map((count) => t('common.nodeCount', { count }))).toEqual([
      'لا عُقد',
      'عقدة واحدة',
      'عقدتان',
      '٣ عُقد',
      '١١ عقدة',
      '١٠٠ عقدة',
    ]);
  });
});

describe('formatters', () => {
  const now = Date.UTC(2026, 11, 29, 12);
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it('writes durations with at most two units', () => {
    const { duration } = createFormatters('en');
    expect(duration(0)).toBe('0 sec');
    expect(duration(90_000)).toBe('1 min, 30 sec');
    expect(duration(2 * 86_400_000 + 3_600_000 + 5_000)).toBe('2 days, 1 hr');
  });

  it('switches from relative time to a date after a week', () => {
    const { relative } = createFormatters('en');
    expect(relative(ago(5_000), now)).toBe('now');
    expect(relative(ago(3 * 3_600_000), now)).toBe('3 hours ago');
    expect(relative(ago(10 * 86_400_000), now)).toBe('Dec 19, 2026');
  });

  it('uses Arabic digits and Levantine months in Arabic', () => {
    expect(createFormatters('ar').relative(ago(10 * 86_400_000), now)).toMatch(
      /١٩.*كانون الأول.*٢٠٢٦/,
    );
  });
});
