import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { memo, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useRun } from '../simulation/runStore';
import { EditorContext } from './editorContext';
import type { FlowEdge as FlowEdgeType } from './flow';

export const FlowEdge = memo(function FlowEdge(props: EdgeProps<FlowEdgeType>) {
  const { id, target, selected } = props;
  const { t } = useTranslation();
  const editor = useContext(EditorContext);
  const state = useRun(({ run }) => run?.edgeStates[id]);
  const isFlowing = useRun(
    ({ run }) => run?.edgeStates[id] === 'taken' && run.nodeStatuses[target] === 'running',
  );
  const [path, labelX, labelY] = getBezierPath(props);

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={clsx(
          state === 'taken' && '[--edge:var(--success)]',
          state === 'skipped' && 'opacity-40 [stroke-dasharray:4_6]',
          isFlowing &&
            'animate-[edge-flow_600ms_linear_infinite] [--edge:var(--accent-strong)] [stroke-dasharray:7_4]',
        )}
      />
      {selected && editor && (
        <EdgeLabelRenderer>
          <button
            type="button"
            aria-label={t('editor.context.deleteConnection')}
            onClick={() => editor.store.getState().disconnect(id)}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            className="nodrag nopan pointer-events-auto absolute flex size-6 items-center justify-center rounded-full border border-line-strong bg-raised text-muted shadow-raised hover:border-danger hover:text-danger"
          >
            <X size={13} aria-hidden />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
