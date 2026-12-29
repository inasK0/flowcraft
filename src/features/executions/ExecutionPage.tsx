import { ReactFlowProvider } from '@xyflow/react';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { PageFallback } from '@/app/Shell';
import type { ExecutionRecord } from '@/engine/types';
import { useFormatters } from '@/i18n/format';
import { useTitle } from '@/lib/useTitle';
import { buttonClass } from '@/ui/button';
import { EmptyState, PageHeader, StatusBadge } from '@/ui/display';
import { ReadonlyCanvas } from '../editor/ReadonlyCanvas';
import { RunLog } from '../simulation/RunLog';
import { RunStoreContext, createRecordedRunStore } from '../simulation/runStore';
import { useExecution, useWorkflow } from '../workflows/queries';

export function ExecutionPage() {
  const { t } = useTranslation();
  const { executionId = '' } = useParams();
  const { data: record, isPending } = useExecution(executionId);
  useTitle(record?.workflowName ?? t('executions.title'));

  if (isPending) return <PageFallback />;
  if (!record) {
    return (
      <EmptyState
        icon={FileQuestion}
        title={t('executions.notFound.title')}
        body={t('executions.notFound.body')}
      >
        <Link to="/executions" className={buttonClass({ variant: 'primary' })}>
          {t('executions.back')}
        </Link>
      </EmptyState>
    );
  }
  return <ExecutionDetails record={record} />;
}

function ExecutionDetails({ record }: { record: ExecutionRecord }) {
  const { t } = useTranslation();
  const format = useFormatters();
  const runStore = useMemo(() => createRecordedRunStore(record), [record]);
  // The workflow may have been deleted since. Links to it are only offered while it exists.
  const { data: workflow } = useWorkflow(record.workflowId);
  const failedId = record.events.find((event) => event.code === 'NODE_FAILED')?.nodeId;
  const canOpenNode =
    record.status === 'failed' && workflow?.nodes.some((node) => node.id === failedId);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:p-8">
      <Link
        to="/executions"
        className="inline-flex items-center gap-1.5 self-start text-xs text-muted hover:text-text"
      >
        <ArrowLeft size={14} aria-hidden className="flip-rtl" />
        {t('executions.back')}
      </Link>
      <PageHeader
        title={record.workflowName}
        actions={
          workflow && (
            <>
              <Link to={`/workflows/${workflow.id}`} className={buttonClass()}>
                {t('executions.openWorkflow')}
              </Link>
              {canOpenNode && (
                <Link
                  to={`/workflows/${workflow.id}?node=${failedId}`}
                  className={buttonClass({ variant: 'primary' })}
                >
                  {t('executions.openNode')}
                </Link>
              )}
            </>
          )
        }
      />
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {[
          {
            label: t('executions.columns.status'),
            value: <StatusBadge status={record.status} />,
          },
          { label: t('executions.columns.started'), value: format.dateTime(record.startedAt) },
          {
            label: t('executions.columns.duration'),
            value: format.duration(record.virtualDuration),
          },
        ].map(({ label, value }) => (
          <div key={label}>
            <dt className="text-xs text-faint">{label}</dt>
            <dd className="flex h-6 items-center">{value}</dd>
          </div>
        ))}
      </dl>

      <figure className="flex flex-col gap-2">
        <div className="h-80 overflow-hidden rounded-lg border border-line">
          <ReactFlowProvider>
            <RunStoreContext value={runStore}>
              <ReadonlyCanvas graph={record.snapshot} label={t('executions.diagram')} />
            </RunStoreContext>
          </ReactFlowProvider>
        </div>
        <figcaption className="text-xs text-faint">{t('executions.snapshotNote')}</figcaption>
      </figure>

      <section>
        <h2 className="mb-2 font-semibold">{t('panel.log')}</h2>
        <div className="rounded-lg border border-line bg-surface">
          <RunLog events={record.events} />
        </div>
      </section>
    </div>
  );
}
