import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type AriaLabelConfig,
  type EdgeTypes,
  type IsValidConnection,
  type NodeProps,
  type NodeTypes,
  type OnConnectEnd,
} from '@xyflow/react';
import {
  ClipboardPaste,
  Copy,
  CopyPlus,
  Play,
  SquareDashedMousePointer,
  Trash2,
} from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { usePreferences } from '@/data/preferences';
import { checkConnection, type ConnectionRequest } from '@/domain/graph';
import { NODE_KINDS, type NodeKind, type SourceHandle } from '@/domain/workflow';
import { Kbd } from '@/ui/display';
import { ContextMenuArea, type MenuGroups } from '@/ui/menu';
import { useDirection } from '@/ui/direction';
import { toast } from '@/ui/toast';
import { useIsRunning, useNodeStatus } from '../simulation/runStore';
import { KIND_STYLE } from '../workflows/nodeKinds';
import { AddNodeMenu, type AddNodeRequest } from './AddNodeMenu';
import { CanvasControls } from './CanvasControls';
import { FlowEdge } from './FlowEdge';
import { NodeCard } from './NodeCard';
import { useEditor, useEditorContext } from './editorContext';
import {
  GRID,
  NODE_WIDTH,
  openingViewport,
  toGraph,
  type FlowEdge as FlowEdgeType,
  type FlowNode,
} from './flow';
import { useEnsureVisible } from './useEnsureVisible';
import { useFollowRun } from './useFollowRun';
import type { useEditorCommands } from './useEditorCommands';

/** Memoised, and subscribed to its own status only: dragging one node renders just that node. */
const EditorNode = memo(function EditorNode({ id, type, data, selected }: NodeProps<FlowNode>) {
  const status = useNodeStatus(id);
  const hasProblem = useEditor(({ issues }) =>
    issues.some((issue) => issue.nodeId === id && issue.severity === 'error'),
  );
  return (
    <NodeCard kind={type} {...data} selected={selected} status={status} hasProblem={hasProblem} />
  );
});

const nodeTypes = Object.fromEntries(
  NODE_KINDS.map((kind) => [kind, EditorNode]),
) as unknown as NodeTypes;
const edgeTypes = { flow: FlowEdge } as unknown as EdgeTypes;

/** The data type of a library item while it is dragged onto the canvas. */
export const DRAG_TYPE = 'application/x-flowcraft-node';

type MenuTarget = { type: 'canvas' } | { type: 'nodes' } | { type: 'edge'; id: string };
type Commands = ReturnType<typeof useEditorCommands>;

export function Canvas({ commands }: { commands: Commands }) {
  const { t } = useTranslation();
  const { store, toggleRun } = useEditorContext();
  const { screenToFlowPosition } = useReactFlow<FlowNode, FlowEdgeType>();
  const nodes = useEditor((state) => state.nodes);
  const edges = useEditor((state) => state.edges);
  const { onNodesChange, onEdgesChange, beginDrag, endDrag } = store.getState();
  const isRunning = useIsRunning();
  const snapToGrid = usePreferences((state) => state.snapToGrid);
  const showMinimap = usePreferences((state) => state.showMinimap);
  const [menuTarget, setMenuTarget] = useState<MenuTarget>({ type: 'canvas' });
  const [addRequest, setAddRequest] = useState<AddNodeRequest | null>(null);
  const menuPoint = useRef({ x: 0, y: 0 });
  const area = useRef<HTMLDivElement>(null);
  const isRtl = useDirection() === 'rtl';
  const ensureVisible = useEnsureVisible(area);
  useFollowRun(ensureVisible);

  // The inspector opens over the canvas and may cover the very node that was just selected.
  const selectedId = useEditor((state) => {
    const selected = state.nodes.filter((node) => node.selected);
    return selected.length === 1 && !selected[0]!.dragging ? selected[0]!.id : undefined;
  });
  useEffect(() => {
    if (selectedId) ensureVisible(selectedId);
  }, [selectedId, ensureVisible]);

  const isValidConnection: IsValidConnection<FlowEdgeType> = (connection) => {
    const state = store.getState();
    return checkConnection(toGraph(state.nodes, state.edges), toRequest(connection)) === null;
  };

  const onConnectEnd: OnConnectEnd = (event, connection) => {
    if (connection.isValid || !connection.fromHandle || !connection.fromNode) return;
    if (connection.toHandle) {
      const [from, to] =
        connection.fromHandle.type === 'source'
          ? [connection.fromHandle, connection.toHandle]
          : [connection.toHandle, connection.fromHandle];
      const problem = checkConnection(
        toGraph(store.getState().nodes, store.getState().edges),
        toRequest({ source: from.nodeId, sourceHandle: from.id ?? null, target: to.nodeId }),
      );
      if (problem) toast(t(`editor.connection.${problem}`), { tone: 'error' });
    } else if (connection.fromHandle.type === 'source' && connection.to) {
      // Letting go over empty canvas is the quickest way to add the next step.
      const point = 'changedTouches' in event ? event.changedTouches[0]! : event;
      setAddRequest({
        screen: { x: point.clientX, y: point.clientY },
        at: { x: connection.to.x, y: connection.to.y - 28 },
        from: {
          source: connection.fromNode.id,
          sourceHandle: (connection.fromHandle.id ?? 'out') as SourceHandle,
        },
      });
    }
  };

  const onDrop = (event: DragEvent) => {
    const kind = event.dataTransfer.getData(DRAG_TYPE) as NodeKind;
    if (!NODE_KINDS.includes(kind) || isRunning) return;
    event.preventDefault();
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    commands.addAt(kind, { x: point.x - NODE_WIDTH / 2, y: point.y - 28 });
  };

  const ariaLabelConfig = useMemo<Partial<AriaLabelConfig>>(
    () => ({ 'minimap.ariaLabel': t('editor.minimap') }),
    [t],
  );

  const menus: Record<MenuTarget['type'], MenuGroups> = {
    canvas: [
      [
        {
          label: t('editor.context.runHere'),
          icon: Play,
          shortcut: <Kbd>Ctrl ↵</Kbd>,
          onSelect: toggleRun,
        },
      ],
      [
        {
          label: t('editor.context.paste'),
          icon: ClipboardPaste,
          shortcut: <Kbd>Ctrl V</Kbd>,
          disabled: !commands.canPaste() || isRunning,
          onSelect: () => commands.paste(screenToFlowPosition(menuPoint.current)),
        },
        {
          label: t('editor.context.selectAll'),
          icon: SquareDashedMousePointer,
          shortcut: <Kbd>Ctrl A</Kbd>,
          onSelect: commands.selectAll,
        },
      ],
    ],
    nodes: [
      [
        {
          label: t('editor.context.copy'),
          icon: Copy,
          shortcut: <Kbd>Ctrl C</Kbd>,
          onSelect: commands.copy,
        },
        {
          label: t('common.duplicate'),
          icon: CopyPlus,
          shortcut: <Kbd>Ctrl D</Kbd>,
          disabled: isRunning,
          onSelect: commands.duplicate,
        },
      ],
      [
        {
          label: t('common.delete'),
          icon: Trash2,
          shortcut: <Kbd>Del</Kbd>,
          danger: true,
          disabled: isRunning,
          onSelect: commands.remove,
        },
      ],
    ],
    edge: [
      [
        {
          label: t('editor.context.deleteConnection'),
          icon: Trash2,
          danger: true,
          disabled: isRunning,
          onSelect: () => menuTarget.type === 'edge' && store.getState().disconnect(menuTarget.id),
        },
      ],
    ],
  };

  return (
    <ContextMenuArea groups={menus[menuTarget.type]}>
      <div
        ref={area}
        className="canvas-area relative h-full"
        onContextMenuCapture={(event) => {
          menuPoint.current = { x: event.clientX, y: event.clientY };
          setMenuTarget({ type: 'canvas' });
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes(DRAG_TYPE) || isRunning) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={onDrop}
      >
        <ReactFlow<FlowNode, FlowEdgeType>
          aria-label={t('editor.canvasLabel')}
          ariaLabelConfig={ariaLabelConfig}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStart={beginDrag}
          onNodeDragStop={endDrag}
          onSelectionDragStart={beginDrag}
          onSelectionDragStop={endDrag}
          onConnect={(connection) => store.getState().connect(toRequest(connection))}
          onConnectEnd={onConnectEnd}
          isValidConnection={isValidConnection}
          onNodeContextMenu={(_, node) => {
            if (!node.selected) store.getState().select([node.id]);
            setMenuTarget({ type: 'nodes' });
          }}
          onSelectionContextMenu={() => setMenuTarget({ type: 'nodes' })}
          onEdgeContextMenu={(_, edge) => setMenuTarget({ type: 'edge', id: edge.id })}
          nodesDraggable={!isRunning}
          nodesConnectable={!isRunning}
          snapToGrid={snapToGrid}
          snapGrid={[GRID, GRID]}
          connectionRadius={28}
          // Deleting goes through the store, which removes nodes and edges as one undo step.
          deleteKeyCode={null}
          minZoom={0.15}
          maxZoom={2}
          attributionPosition="bottom-center"
          onInit={(instance) => {
            const { width, height } = area.current!.getBoundingClientRect();
            void instance.setViewport(openingViewport(store.getState().nodes, { width, height }));
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={GRID * 3}
            size={1.5}
            color="var(--line)"
          />
          {showMinimap && nodes.length > 0 && (
            <MiniMap
              // On the start side, because the inspector opens over the end side.
              position={isRtl ? 'bottom-right' : 'bottom-left'}
              pannable
              zoomable
              width={176}
              height={112}
              className="mb-15! max-md:hidden"
              nodeColor={(node) => KIND_STYLE[node.type as NodeKind].color}
              nodeBorderRadius={12}
              maskColor="color-mix(in oklab, var(--canvas) 70%, transparent)"
            />
          )}
        </ReactFlow>
        <CanvasControls />
        <AddNodeMenu
          request={addRequest}
          onClose={() => setAddRequest(null)}
          onPick={(kind, { at, from }) => commands.addAt(kind, at, from)}
        />
      </div>
    </ContextMenuArea>
  );
}

function toRequest(connection: {
  source: string;
  sourceHandle?: string | null;
  target: string;
}): ConnectionRequest {
  return {
    source: connection.source,
    sourceHandle: (connection.sourceHandle ?? 'out') as SourceHandle,
    target: connection.target,
  };
}
