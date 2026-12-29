import { useReactFlow } from '@xyflow/react';
import { useCallback, type RefObject } from 'react';
import { useEditorContext } from './editorContext';
import { NODE_WIDTH } from './flow';

const NODE_HEIGHT = 110;

/**
 * Pans the canvas just enough to show a node, and not at all if it is visible already. The
 * inspector opens over the canvas, so what it covers does not count as visible.
 */
export function useEnsureVisible(areaRef: RefObject<HTMLElement | null>) {
  const { store } = useEditorContext();
  const flow = useReactFlow();

  return useCallback(
    (nodeId: string) => {
      const node = store.getState().nodes.find((item) => item.id === nodeId);
      const canvas = areaRef.current?.getBoundingClientRect();
      if (!node || !canvas) return;

      const panel = document.getElementById('inspector')?.getBoundingClientRect();
      const isPanelLeft = panel !== undefined && panel.left <= canvas.left;
      const left = isPanelLeft ? panel.right : canvas.left;
      const right = panel && !isPanelLeft ? panel.left : canvas.right;

      const { x, y } = node.position;
      const start = flow.flowToScreenPosition({ x, y });
      const end = flow.flowToScreenPosition({ x: x + NODE_WIDTH, y: y + NODE_HEIGHT });
      const dx = shift(start.x, end.x, left, right);
      const dy = shift(start.y, end.y, canvas.top, canvas.bottom);
      if (dx === 0 && dy === 0) return;

      const viewport = flow.getViewport();
      void flow.setViewport(
        { ...viewport, x: viewport.x + dx, y: viewport.y + dy },
        { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260 },
      );
    },
    [areaRef, store, flow],
  );
}

/** How far to move the range start–end so that it lies between min and max, with some air. */
function shift(start: number, end: number, min: number, max: number): number {
  const air = 28;
  if (start < min) return min + air - start;
  if (end > max) return max - air - end;
  return 0;
}
