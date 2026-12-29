import { expect, it } from 'vitest';

const sources = import.meta.glob<string>('../**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * `ml-2` stays on the left in Arabic while `ms-2` moves with the text, and nothing else in the
 * build would notice the difference. The files listed here are left to right on purpose.
 */
const PHYSICAL =
  /(?<=["'\s:!-])(?:ml|mr|pl|pr|left|right|border-l|border-r)-[\w[(]|text-(?:left|right)\b/;
const ALLOWED = [
  'NodeCard.tsx', // The canvas always runs left to right.
  'RunLog.tsx', // JSON is always left to right.
  'dialog.tsx', // Centred with left-1/2.
];

it('uses logical classes, so every layout mirrors in Arabic', () => {
  const offenders = Object.entries(sources)
    .filter(([path]) => !ALLOWED.some((name) => path.endsWith(name)))
    .flatMap(([path, source]) =>
      source
        .split('\n')
        .flatMap((line, index) => (PHYSICAL.test(line) ? [`${path}:${index + 1}`] : [])),
    );
  expect(offenders).toEqual([]);
});
