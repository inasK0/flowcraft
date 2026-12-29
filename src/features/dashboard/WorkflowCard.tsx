import clsx from 'clsx';
import { CopyPlus, Download, EllipsisVertical, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { WorkflowDocument } from '@/domain/workflow';
import type { ExecutionRecord } from '@/engine/types';
import { useFormatters } from '@/i18n/format';
import { buttonClass } from '@/ui/button';
import { ConfirmDialog } from '@/ui/dialog';
import { StatusBadge, Tag } from '@/ui/display';
import { Menu } from '@/ui/menu';
import { toast } from '@/ui/toast';
import { GraphThumbnail } from '../workflows/GraphThumbnail';
import { useRemoveWorkflow } from '../workflows/queries';
import type { useWorkflowActions } from '../workflows/useWorkflowActions';

type WorkflowCardProps = {
  workflow: WorkflowDocument;
  lastRun: ExecutionRecord | undefined;
  actions: ReturnType<typeof useWorkflowActions>;
};

export function WorkflowCard({ workflow, lastRun, actions }: WorkflowCardProps) {
  const { t } = useTranslation();
  const format = useFormatters();
  const { mutate: remove } = useRemoveWorkflow();
  const [isConfirming, setIsConfirming] = useState(false);
  const { id, name } = workflow;

  return (
    <article className="group relative flex flex-col rounded-lg border border-line bg-surface transition-colors duration-120 focus-within:border-line-strong hover:border-line-strong">
      <GraphThumbnail
        graph={workflow}
        className="h-30 w-full rounded-t-lg bg-canvas p-3 opacity-80 transition-opacity duration-160 group-hover:opacity-100"
      />
      <div className="flex flex-1 flex-col gap-1 border-t border-line p-3.5">
        <div className="flex items-center gap-2">
          {/* The link stretches over the card, while the menu stays a separate control. */}
          <Link
            to={`/workflows/${id}`}
            dir="auto"
            className="min-w-0 truncate font-semibold after:absolute after:inset-0 after:rounded-lg"
          >
            {name}
          </Link>
          {workflow.isSample && <Tag>{t('common.sample')}</Tag>}
          <div className="relative z-10 -my-1 ms-auto -me-1.5">
            <Menu
              trigger={
                <button
                  type="button"
                  aria-label={t('common.moreActions', { name })}
                  className={clsx(buttonClass({ variant: 'ghost' }), 'size-8 px-0!')}
                >
                  <EllipsisVertical size={16} aria-hidden />
                </button>
              }
              groups={[
                [
                  {
                    label: t('common.duplicate'),
                    icon: CopyPlus,
                    onSelect: () => void actions.duplicate(workflow),
                  },
                  {
                    label: t('common.export'),
                    icon: Download,
                    onSelect: () => actions.exportFile(workflow),
                  },
                ],
                [
                  {
                    label: t('common.delete'),
                    icon: Trash2,
                    danger: true,
                    onSelect: () => setIsConfirming(true),
                  },
                ],
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-faint">
          <span>
            {t('common.nodeCount', { count: workflow.nodes.length })} ·{' '}
            {t('dashboard.updated', { when: format.relative(workflow.updatedAt) })}
          </span>
          {lastRun ? (
            <StatusBadge status={lastRun.status} />
          ) : (
            <span>{t('dashboard.neverRun')}</span>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={t('dashboard.deleteTitle', { name })}
        body={t('dashboard.deleteBody')}
        confirmLabel={t('common.delete')}
        onConfirm={() => remove(id, { onSuccess: () => toast(t('dashboard.deleted', { name })) })}
      />
    </article>
  );
}
