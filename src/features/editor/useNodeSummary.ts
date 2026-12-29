import { useTranslation } from 'react-i18next';
import { DELAY_UNIT_MS, UNARY_OPERATORS, type NodeConfig, type NodeKind } from '@/domain/workflow';
import { useFormatters } from '@/i18n/format';
import { parseJsonObject } from '@/lib/json';

/**
 * Keeps code such as `order.total` readable inside an Arabic sentence. Without these invisible
 * marks (LRI and PDI) its dots and braces would jump to the wrong side.
 */
const code = (text: string) => `\u2066${text}\u2069`;

/** One line that says what a node does, so the workflow can be read without opening each node. */
export function useNodeSummary(kind: NodeKind, config: NodeConfig): string {
  const { t } = useTranslation();
  const format = useFormatters();

  const summaries: { [K in NodeKind]: (config: NodeConfig<K>) => string } = {
    start: ({ sampleInput }) => {
      const sample = parseJsonObject(sampleInput);
      return sample.ok
        ? t('summary.start', { count: Object.keys(sample.value).length })
        : t('summary.startInvalid');
    },
    action: ({ method, url }) =>
      `${method} ${url.replace(/^https?:\/\//, '') || t('summary.empty')}`,
    condition: ({ rules }) => {
      const [first, ...others] = rules;
      if (!first?.field) return t('summary.noRules');
      const value = UNARY_OPERATORS.has(first.operator) ? '' : ` ${code(first.value)}`;
      const more = others.length > 0 ? ` ${t('summary.moreRules', { count: others.length })}` : '';
      return `${code(first.field)} ${t(`operators.${first.operator}`)}${value}${more}`;
    },
    notification: ({ channel, recipient }) =>
      `${t(`channels.${channel}`)}: ${recipient ? code(recipient) : t('summary.noRecipient')}`,
    delay: ({ amount, unit }) =>
      t('summary.delay', { duration: format.duration(amount * DELAY_UNIT_MS[unit], 'long') }),
    data: ({ assignments }) =>
      assignments
        .map(({ path }) => path)
        .filter(Boolean)
        .join(', ') || t('summary.noAssignments'),
    end: ({ result }) => result || t('summary.empty'),
  };
  return (summaries[kind] as (config: NodeConfig) => string)(config);
}
