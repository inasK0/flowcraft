import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { LOCALES, type Language } from './index';

const RELATIVE_STEPS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

const DURATION_STEPS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1_000],
] as const;

/** Explicit fields, because Arabic "medium" dates are digits only and lose the month name. */
const DATE_FIELDS = { day: 'numeric', month: 'short', year: 'numeric' } as const;

export function createFormatters(language: Language) {
  const locale = LOCALES[language];
  const dateTime = new Intl.DateTimeFormat(locale, {
    ...DATE_FIELDS,
    hour: 'numeric',
    minute: '2-digit',
  });
  const date = new Intl.DateTimeFormat(locale, DATE_FIELDS);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const list = new Intl.ListFormat(locale, { type: 'unit', style: 'short' });

  return {
    number: (value: number) => number.format(value),
    percent: (ratio: number) => percent.format(ratio),
    dateTime: (iso: string) => dateTime.format(new Date(iso)),
    /** "5 minutes ago" for recent moments, a date once it is more than a week old. */
    relative: (iso: string, now = Date.now()) => {
      const difference = new Date(iso).getTime() - now;
      if (Math.abs(difference) > 7 * 86_400_000) return date.format(new Date(iso));
      for (const [unit, size] of RELATIVE_STEPS) {
        if (Math.abs(difference) >= size)
          return relative.format(Math.trunc(difference / size), unit);
      }
      return relative.format(0, 'second');
    },
    /** The two largest units: "2 days, 3 hr". */
    duration: (ms: number, unitDisplay: 'short' | 'long' = 'short') => {
      const parts: string[] = [];
      let rest = Math.round(ms / 1000) * 1000;
      for (const [unit, size] of DURATION_STEPS) {
        const amount = Math.floor(rest / size);
        rest -= amount * size;
        if (amount > 0 || (unit === 'second' && parts.length === 0)) {
          parts.push(
            new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay }).format(amount),
          );
        }
      }
      return list.format(parts.slice(0, 2));
    },
  };
}

export function useFormatters() {
  const { i18n } = useTranslation();
  return useMemo(() => createFormatters(i18n.language as Language), [i18n.language]);
}
