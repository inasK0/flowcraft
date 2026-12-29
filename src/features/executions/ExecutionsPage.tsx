import { History, SearchX, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FINISHED_STATUSES } from '@/engine/types';
import { useFormatters } from '@/i18n/format';
import { matches, useSearchState } from '@/lib/useSearchState';
import { useTitle } from '@/lib/useTitle';
import { Button } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { EmptyState, PageHeader, Skeleton, StatusBadge, Tag } from '@/ui/display';
import { SearchInput } from '@/ui/field';
import { Segmented } from '@/ui/segmented';
import { toast } from '@/ui/toast';
import { useClearExecutions, useExecutions } from '../workflows/queries';

export function ExecutionsPage() {
  const { t } = useTranslation();
  const format = useFormatters();
  const { data: executions, isPending, isError, refetch } = useExecutions();
  const { mutate: clearHistory } = useClearExecutions();
  const { values, set, clear } = useSearchState('q', 'status');
  const [isConfirming, setIsConfirming] = useState(false);
  useTitle(t('executions.title'));

  const visible = executions?.filter(
    (run) =>
      matches(values.q, run.workflowName) && (values.status === '' || run.status === values.status),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-8">
      <PageHeader
        title={t('executions.title')}
        subtitle={t('executions.subtitle')}
        actions={
          executions &&
          executions.length > 0 && (
            <Button icon={Trash2} onClick={() => setIsConfirming(true)}>
              {t('executions.clear')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap gap-3">
        <SearchInput
          label={t('executions.searchPlaceholder')}
          value={values.q}
          onChange={(value) => set('q', value)}
          className="min-w-52 flex-1 sm:max-w-sm"
        />
        <Segmented
          label={t('executions.statusLabel')}
          value={values.status || 'all'}
          options={[
            { value: 'all', label: t('common.all') },
            ...FINISHED_STATUSES.map((value) => ({ value, label: t(`runStatus.${value}`) })),
          ]}
          onChange={(value) => set('status', value === 'all' ? '' : value)}
        />
      </div>

      {isPending && <Skeleton className="h-64" />}
      {isError && (
        <EmptyState icon={TriangleAlert} title={t('errors.title')} body={t('errors.storage')}>
          <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
        </EmptyState>
      )}
      {executions?.length === 0 && (
        <EmptyState
          icon={History}
          title={t('executions.empty.title')}
          body={t('executions.empty.body')}
        />
      )}
      {executions && executions.length > 0 && visible?.length === 0 && (
        <EmptyState
          icon={SearchX}
          title={t('executions.noResults.title')}
          body={t('executions.noResults.body')}
        >
          <Button onClick={clear}>{t('common.clearFilters')}</Button>
        </EmptyState>
      )}
      {visible && visible.length > 0 && (
        <table className="w-full table-fixed border-collapse text-start">
          <thead className="text-xs text-faint">
            <tr className="border-b border-line *:py-2 *:text-start *:font-medium">
              <th scope="col">{t('executions.columns.workflow')}</th>
              <th scope="col" className="w-28">
                {t('executions.columns.status')}
              </th>
              <th scope="col" className="w-36 sm:w-48">
                {t('executions.columns.started')}
              </th>
              <th scope="col" className="w-36 max-md:hidden">
                {t('executions.columns.duration')}
              </th>
              <th scope="col" className="w-20 max-md:hidden">
                {t('executions.columns.steps')}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((run) => (
              <tr
                key={run.id}
                className="relative border-b border-line transition-colors duration-120 *:py-2.5 hover:bg-surface"
              >
                <td className="pe-3">
                  <span className="flex items-center gap-2">
                    <Link
                      to={`/executions/${run.id}`}
                      dir="auto"
                      className="min-w-0 truncate font-medium after:absolute after:inset-0"
                    >
                      {run.workflowName}
                    </Link>
                    {run.isSample && <Tag>{t('common.sample')}</Tag>}
                  </span>
                </td>
                <td>
                  <StatusBadge status={run.status} />
                </td>
                <td className="truncate text-muted" title={format.dateTime(run.startedAt)}>
                  {format.relative(run.startedAt)}
                </td>
                <td className="text-muted tabular-nums max-md:hidden">
                  {format.duration(run.virtualDuration)}
                </td>
                <td className="text-muted tabular-nums max-md:hidden">
                  {format.number(
                    Object.values(run.nodeStatuses).filter((status) => status !== 'skipped').length,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={t('executions.clearTitle')}
        body={t('executions.clearBody')}
        confirmLabel={t('executions.clear')}
        onConfirm={() =>
          clearHistory(undefined, { onSuccess: () => toast(t('executions.cleared')) })
        }
      />
    </div>
  );
}
