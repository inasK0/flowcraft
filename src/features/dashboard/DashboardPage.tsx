import { FileUp, Plus, SearchX, TriangleAlert, Workflow } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ExecutionRecord } from '@/engine/types';
import { useFormatters } from '@/i18n/format';
import { matches, useSearchState } from '@/lib/useSearchState';
import { useTitle } from '@/lib/useTitle';
import { Button, buttonClass } from '@/ui/button';
import { EmptyState, PageHeader, Skeleton, StatusBadge } from '@/ui/display';
import { SearchInput } from '@/ui/field';
import { Segmented } from '@/ui/segmented';
import { useExecutions, useWorkflows } from '../workflows/queries';
import { useWorkflowActions } from '../workflows/useWorkflowActions';
import { WorkflowCard } from './WorkflowCard';

export function DashboardPage() {
  const { t } = useTranslation();
  const actions = useWorkflowActions();
  const fileInput = useRef<HTMLInputElement>(null);
  const { data: workflows, isPending, isError, refetch } = useWorkflows();
  const { data: executions = [] } = useExecutions();
  const { values, set, clear } = useSearchState('q', 'show');
  useTitle(t('dashboard.title'));

  const lastRuns = useMemo(() => {
    const latest = new Map<string, ExecutionRecord>();
    for (const run of executions) if (!latest.has(run.workflowId)) latest.set(run.workflowId, run);
    return latest;
  }, [executions]);

  const visible = workflows?.filter(
    (workflow) =>
      matches(values.q, workflow.name) &&
      (values.show === '' || workflow.isSample === (values.show === 'samples')),
  );

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 sm:p-8">
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('app.tagline')}
        actions={
          <>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              hidden
              data-testid="import-file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = ''; // Choosing the same file again must work.
                if (file) void actions.importFile(file);
              }}
            />
            <Button icon={FileUp} onClick={() => fileInput.current?.click()}>
              {t('common.import')}
            </Button>
            <Button
              variant="primary"
              icon={Plus}
              disabled={actions.isPending}
              onClick={() => void actions.createBlank()}
            >
              {t('dashboard.new')}
            </Button>
          </>
        }
      />

      <Stats workflowCount={workflows?.length ?? 0} executions={executions} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label={t('dashboard.title')} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <SearchInput
              label={t('dashboard.searchPlaceholder')}
              value={values.q}
              onChange={(value) => set('q', value)}
              className="min-w-52 flex-1"
            />
            <Segmented
              label={t('dashboard.filterLabel')}
              value={values.show || 'all'}
              options={[
                { value: 'all', label: t('common.all') },
                { value: 'mine', label: t('dashboard.filterMine') },
                { value: 'samples', label: t('dashboard.filterSamples') },
              ]}
              onChange={(value) => set('show', value === 'all' ? '' : value)}
            />
          </div>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-52" />
              <Skeleton className="h-52" />
            </div>
          )}
          {isError && (
            <EmptyState icon={TriangleAlert} title={t('errors.title')} body={t('errors.storage')}>
              <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
            </EmptyState>
          )}
          {visible && visible.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2">
              {visible.map((workflow) => (
                <li key={workflow.id}>
                  <WorkflowCard
                    workflow={workflow}
                    lastRun={lastRuns.get(workflow.id)}
                    actions={actions}
                  />
                </li>
              ))}
            </ul>
          )}
          {workflows?.length === 0 && (
            <EmptyState
              icon={Workflow}
              title={t('dashboard.empty.title')}
              body={t('dashboard.empty.body')}
            >
              <Button variant="primary" icon={Plus} onClick={() => void actions.createBlank()}>
                {t('dashboard.new')}
              </Button>
              <Link to="/templates" className={buttonClass()}>
                {t('dashboard.empty.template')}
              </Link>
            </EmptyState>
          )}
          {workflows && workflows.length > 0 && visible?.length === 0 && (
            <EmptyState
              icon={SearchX}
              title={t('dashboard.noResults.title')}
              body={t('dashboard.noResults.body')}
            >
              <Button onClick={clear}>{t('common.clearFilters')}</Button>
            </EmptyState>
          )}
        </section>
        <RecentRuns executions={executions.slice(0, 6)} />
      </div>
    </div>
  );
}

/** Counted from what is stored in this browser. Nothing here is an invented number. */
function Stats({
  workflowCount,
  executions,
}: {
  workflowCount: number;
  executions: ExecutionRecord[];
}) {
  const { t } = useTranslation();
  const format = useFormatters();
  const succeeded = executions.filter((run) => run.status === 'succeeded').length;
  const last = executions[0];
  const items = [
    [t('dashboard.stats.workflows'), format.number(workflowCount)],
    [t('dashboard.stats.runs'), format.number(executions.length)],
    [
      t('dashboard.stats.successRate'),
      executions.length > 0
        ? format.percent(succeeded / executions.length)
        : t('dashboard.stats.none'),
    ],
    [
      t('dashboard.stats.lastRun'),
      last ? format.relative(last.startedAt) : t('dashboard.stats.none'),
    ],
  ];
  return (
    <dl
      aria-label={t('dashboard.stats.label')}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4"
    >
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse bg-surface px-4 py-3">
          <dt className="text-xs text-faint">{label}</dt>
          <dd className="text-lg font-semibold tabular-nums first-letter:uppercase">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecentRuns({ executions }: { executions: ExecutionRecord[] }) {
  const { t } = useTranslation();
  const format = useFormatters();
  return (
    <section aria-labelledby="recent-runs">
      <div className="flex h-9 items-center justify-between">
        <h2 id="recent-runs" className="font-semibold">
          {t('dashboard.activity')}
        </h2>
        {executions.length > 0 && (
          <Link to="/executions" className="text-xs text-muted hover:text-text hover:underline">
            {t('dashboard.viewAll')}
          </Link>
        )}
      </div>
      {executions.length === 0 ? (
        <p className="py-2 text-faint">{t('dashboard.activityEmpty')}</p>
      ) : (
        <ul className="border-t border-line">
          {executions.map((run) => (
            <li key={run.id} className="border-b border-line">
              <Link to={`/executions/${run.id}`} className="block py-2.5 hover:bg-surface">
                <span className="block truncate font-medium">{run.workflowName}</span>
                <span className="flex items-center justify-between gap-2 text-xs text-faint">
                  <StatusBadge status={run.status} />
                  {format.relative(run.startedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
