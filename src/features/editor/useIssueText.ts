import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Issue } from '@/domain/validation';
import type { SourceHandle } from '@/domain/workflow';
import type { en } from '@/i18n/en';

type FieldKey = keyof typeof en.inspector;

export function useIssueText() {
  const { t } = useTranslation();
  return useCallback(
    ({ code, params }: Issue) =>
      t(`issues.${code}`, {
        path: params?.path ?? '',
        branch: params?.branch ? t(`handles.${params.branch as SourceHandle}`) : '',
      }),
    [t],
  );
}

/**
 * The label a field has in the inspector. A list of problems needs it, because "This field is
 * required" says nothing when the field is not next to it. `rules.0.value` becomes "Rule 1 · Value".
 */
export function useFieldLabel() {
  const { t } = useTranslation();
  return useCallback(
    (field: string) => {
      const [name, index, part] = field.split('.');
      if (index === undefined) return t(`inspector.${name as Extract<FieldKey, 'url'>}`);
      const item = t(name === 'rules' ? 'inspector.rule' : 'inspector.assignment', {
        index: Number(index) + 1,
      });
      return `${item} · ${t(`inspector.${part as Extract<FieldKey, 'value'>}`)}`;
    },
    [t],
  );
}
