import { useReactFlow } from '@xyflow/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConnectionRequest } from '@/domain/graph';
import { sourceHandlesOf, type NodeKind, type WorkflowGraph } from '@/domain/workflow';
import { toast } from '@/ui/toast';
import { useEditorContext } from './editorContext';
import type { EditorStore, Position } from './editorStore';
import { NODE_WIDTH } from './flow';

/** Lives outside React and the editor, so nodes can be pasted into another workflow. */
let clipboard: WorkflowGraph | null = null;

const STEP_X = NODE_WIDTH + 48;
/** A condition is the tallest node, at about 145. The rest is space between two nodes. */
const STEP_Y = 176;

/** Moves a position down until it does not cover an existing node. */
function freeSpot(store: EditorStore, start: Position): Position {
  const { nodes } = store.getState();
  const { x } = start;
  let { y } = start;
  while (
    nodes.some(
      ({ position }) => Math.abs(position.x - x) < NODE_WIDTH && Math.abs(position.y - y) < STEP_Y,
    )
  ) {
    y += STEP_Y;
  }
  return { x, y };
}

/** What the toolbar, the context menu and the keyboard have in common. */
export function useEditorCommands() {
  const { t } = useTranslation();
  const { store } = useEditorContext();
  const { screenToFlowPosition, setCenter, getZoom } = useReactFlow();

  return useMemo(() => {
    const addAt = (kind: NodeKind, at: Position, from?: Omit<ConnectionRequest, 'target'>) =>
      store.getState().addNode(kind, t(`nodes.${kind}.name`), at, from);

    const place = (graph: WorkflowGraph, offset: Position) =>
      store.getState().insert(graph, offset);

    return {
      addAt,

      /** Adds a node without a pointer: after the selected node, or in the middle of the view. */
      add: (kind: NodeKind) => {
        const { nodes, edges } = store.getState();
        const selected = nodes.filter((node) => node.selected);
        const previous = selected.length === 1 ? selected[0] : undefined;
        const openHandle =
          previous &&
          sourceHandlesOf(previous.type).find(
            (handle) =>
              !edges.some((edge) => edge.source === previous.id && edge.sourceHandle === handle),
          );
        const canvas = document.querySelector('.react-flow')!.getBoundingClientRect();
        const middle = screenToFlowPosition({
          x: canvas.left + canvas.width / 2,
          y: canvas.top + canvas.height / 2,
        });
        const at = freeSpot(
          store,
          previous
            ? { x: previous.position.x + STEP_X, y: previous.position.y }
            : { x: Math.round(middle.x - NODE_WIDTH / 2), y: Math.round(middle.y - 40) },
        );
        addAt(kind, at, openHandle && { source: previous.id, sourceHandle: openHandle });
        if (previous) {
          void setCenter(at.x + NODE_WIDTH / 2, at.y + 40, { zoom: getZoom(), duration: 260 });
        }
      },

      copy: () => {
        const selection = store.getState().selection();
        if (selection.nodes.length > 0) clipboard = structuredClone(selection);
      },
      canPaste: () => clipboard !== null,
      /** At the pointer when there is one, otherwise next to the original. */
      paste: (at?: Position) => {
        if (!clipboard) return;
        const left = Math.min(...clipboard.nodes.map((node) => node.position.x));
        const top = Math.min(...clipboard.nodes.map((node) => node.position.y));
        place(clipboard, at ? { x: at.x - left, y: at.y - top } : { x: 40, y: 40 });
      },
      duplicate: () => place(store.getState().selection(), { x: 40, y: 40 }),

      /** Deleting is undoable, so it asks nothing and offers a way back instead. */
      remove: () => {
        const count = store.getState().removeSelection();
        if (count > 0) {
          toast(t('editor.deletedNodes', { count }), {
            action: { label: t('common.undo'), onClick: () => store.getState().undo() },
          });
        }
      },
      selectAll: () => store.getState().select(store.getState().nodes.map((node) => node.id)),

      /** Selects a node and brings it into view. */
      reveal: (id: string) => {
        const node = store.getState().nodes.find((item) => item.id === id);
        if (!node) return;
        store.getState().select([id]);
        void setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + 50, {
          zoom: Math.max(getZoom(), 0.8),
          duration: 260,
        });
      },
    };
  }, [store, t, screenToFlowPosition, setCenter, getZoom]);
}
