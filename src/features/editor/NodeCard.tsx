import { Handle, Position } from '@xyflow/react';
import clsx from 'clsx';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { acceptsInput, sourceHandlesOf, type NodeConfig, type NodeKind } from '@/domain/workflow';
import type { NodeStatus } from '@/engine/types';
import { STATUS_STYLE } from '@/ui/display';
import { useDirection } from '@/ui/direction';
import { KindIcon } from '../workflows/KindIcon';
import { useNodeSummary } from './useNodeSummary';

type NodeCardProps = {
  kind: NodeKind;
  name: string;
  config: NodeConfig;
  selected: boolean;
  status?: NodeStatus | undefined;
  hasProblem?: boolean;
};

const STATUS_BORDER: Record<NodeStatus, string> = {
  running:
    'border-accent-strong shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent-strong)_22%,transparent)]',
  succeeded: 'border-success',
  failed: 'border-danger',
  stopped: 'border-warning',
  skipped: 'border-dashed border-line-strong opacity-55',
};

export function NodeCard({ kind, name, config, selected, status, hasProblem }: NodeCardProps) {
  const { t } = useTranslation();
  // The canvas itself always runs left to right, so the text inside sets its own direction.
  const direction = useDirection();
  const summary = useNodeSummary(kind, config);
  const handles = sourceHandlesOf(kind);
  const Status = status && STATUS_STYLE[status];

  return (
    <div
      className={clsx(
        'group relative w-54 border bg-raised shadow-raised transition-[border-color,box-shadow,opacity] duration-160',
        // The outer edge of the first and last node is round: a workflow has visible ends.
        kind === 'start' && 'rounded-lg rounded-l-[29px]',
        kind === 'end' && 'rounded-lg rounded-r-[29px]',
        kind !== 'start' && kind !== 'end' && 'rounded-lg',
        status
          ? STATUS_BORDER[status]
          : hasProblem
            ? 'border-danger'
            : 'border-line hover:border-line-strong',
        selected && 'outline-2 outline-offset-2 outline-accent-strong',
      )}
    >
      {acceptsInput(kind) && (
        <Handle type="target" id="in" position={Position.Left} className="top-7!" />
      )}

      <div
        dir={direction}
        className={clsx('flex h-14 items-center gap-2.5 px-3', kind === 'start' && 'ps-3.5')}
      >
        <KindIcon kind={kind} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm leading-5 font-medium text-text">
            {name || t(`nodes.${kind}.name`)}
          </div>
          <div className="truncate text-2xs text-faint">{t(`nodes.${kind}.name`)}</div>
        </div>
        {Status ? (
          <Status.icon
            size={17}
            role="img"
            aria-label={t(`runStatus.${status}`)}
            className={clsx('shrink-0', Status.text, status === 'running' && 'animate-spin')}
          />
        ) : (
          hasProblem && (
            <TriangleAlert
              size={16}
              role="img"
              aria-label={t('editor.nodeProblems')}
              className="shrink-0 text-danger"
            />
          )
        )}
      </div>

      <div
        // Summaries are sentences in the interface language, except the ones that are only code.
        dir={kind === 'action' || kind === 'data' || kind === 'end' ? 'auto' : direction}
        className={clsx(
          'truncate border-t border-line px-3 py-1.5 font-mono text-2xs text-muted',
          direction === 'rtl' && 'text-right',
          kind === 'end' && 'pr-5',
          kind === 'start' && 'pl-5',
        )}
      >
        {summary}
      </div>

      {kind === 'condition' ? (
        <div className="border-t border-line">
          {handles.map((handle) => (
            <div
              key={handle}
              className="relative flex h-7 items-center justify-end pr-4 text-2xs font-medium text-muted"
            >
              {t(`handles.${handle}`)}
              <Handle type="source" id={handle} position={Position.Right} />
            </div>
          ))}
        </div>
      ) : (
        handles.map((handle) => (
          <Handle
            key={handle}
            type="source"
            id={handle}
            position={Position.Right}
            className="top-7!"
          />
        ))
      )}
    </div>
  );
}
