import type { EdgeChange, NodeChange } from '@xyflow/react';
import { createStore, type StoreApi } from 'zustand';
import { cloneGraph, createNode } from '@/domain/factory';
import { checkConnection, type ConnectionProblem, type ConnectionRequest } from '@/domain/graph';
import { validateWorkflow, type Issue } from '@/domain/validation';
import type {
  NodeConfig,
  NodeKind,
  SourceHandle,
  WorkflowDocument,
  WorkflowGraph,
} from '@/domain/workflow';
import { createId } from '@/lib/id';
import { toFlowEdge, toFlowNode, toGraph, type FlowEdge, type FlowNode } from './flow';

/** The part of the state that undo and redo travel through. */
type Snapshot = { name: string; nodes: FlowNode[]; edges: FlowEdge[] };
type DocumentMeta = Pick<
  WorkflowDocument,
  'id' | 'revision' | 'isSample' | 'createdAt' | 'updatedAt'
>;

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';
export type Position = { x: number; y: number };

/** Iterable batches of changes, as React Flow hands them to its event handlers. */
type Changes<Change, Element> = Iterable<Change> & { applyTo(elements: Element[]): Element[] };

export type EditorState = Snapshot & {
  meta: DocumentMeta;
  past: Snapshot[];
  future: Snapshot[];
  issues: Issue[];
  /** Goes up with every change to the document. Auto-save compares it with the last saved value. */
  changeCount: number;
  saveStatus: SaveStatus;
  /** The version found in storage when a save was refused. */
  conflict: WorkflowDocument | null;

  toDocument: () => WorkflowDocument;
  load: (document: WorkflowDocument) => void;
  rename: (name: string) => void;
  addNode: (
    kind: NodeKind,
    name: string,
    at: Position,
    from?: Omit<ConnectionRequest, 'target'>,
  ) => string;
  updateNode: (
    id: string,
    field: string,
    change: { name?: string; config?: Partial<NodeConfig> },
  ) => void;
  connect: (request: ConnectionRequest) => ConnectionProblem | null;
  disconnect: (edgeId: string) => void;
  insert: (graph: WorkflowGraph, offset: Position) => void;
  removeSelection: () => number;
  select: (ids: readonly string[]) => void;
  selection: () => WorkflowGraph;
  undo: () => void;
  redo: () => void;

  onNodesChange: (changes: Changes<NodeChange<FlowNode>, FlowNode>) => void;
  onEdgesChange: (changes: Changes<EdgeChange<FlowEdge>, FlowEdge>) => void;
  beginDrag: () => void;
  endDrag: () => void;
};

export type EditorStore = StoreApi<EditorState>;

const HISTORY_LIMIT = 100;
/** Changes to the same field within this time become one undo step, like in a text editor. */
const MERGE_WINDOW_MS = 1_000;

function metaOf(document: WorkflowDocument): DocumentMeta {
  const { id, revision, isSample, createdAt, updatedAt } = document;
  return { id, revision, isSample, createdAt, updatedAt };
}

/** Returns the same array and node objects wherever nothing changes, so React can skip them. */
function withSelection(nodes: FlowNode[], selected: ReadonlySet<string>): FlowNode[] {
  return nodes.map((node) =>
    Boolean(node.selected) === selected.has(node.id)
      ? node
      : { ...node, selected: selected.has(node.id) },
  );
}

/**
 * One store per open workflow. It is created with the editor page and dropped with it, so no
 * state can leak from one workflow into the next.
 */
export function createEditorStore(document: WorkflowDocument): EditorStore {
  let lastGroup: { key: string; at: number } | null = null;
  let dragOrigin: Snapshot | null = null;

  return createStore<EditorState>()((set, get) => {
    const snapshot = (): Snapshot => {
      const { name, nodes, edges } = get();
      return { name, nodes, edges };
    };

    /**
     * Every change to the document goes through here, which is what makes undo reliable.
     * History keeps whole snapshots. Because updates are immutable, two snapshots share every node
     * that did not change, so a step costs a few array slots and not a copy of the workflow.
     */
    const commit = (change: Partial<Snapshot>, group?: string) => {
      const now = Date.now();
      const merges = group && lastGroup?.key === group && now - lastGroup.at < MERGE_WINDOW_MS;
      lastGroup = group ? { key: group, at: now } : null;
      const next = { ...snapshot(), ...change };
      set((state) => ({
        ...change,
        past: merges ? state.past : [...state.past, snapshot()].slice(-HISTORY_LIMIT),
        future: [],
        issues: validateWorkflow(toGraph(next.nodes, next.edges)),
        changeCount: state.changeCount + 1,
      }));
    };

    const travel = (from: 'past' | 'future', to: 'past' | 'future') => {
      const target = get()[from].at(-1);
      if (!target) return;
      lastGroup = null;
      const selected = new Set(get().nodes.flatMap((node) => (node.selected ? [node.id] : [])));
      set((state) => ({
        name: target.name,
        nodes: withSelection(target.nodes, selected),
        edges: target.edges,
        [from]: state[from].slice(0, -1),
        [to]: [...state[to], snapshot()],
        issues: validateWorkflow(toGraph(target.nodes, target.edges)),
        changeCount: state.changeCount + 1,
      }));
    };

    const contentOf = (source: WorkflowDocument) => ({
      name: source.name,
      nodes: source.nodes.map(toFlowNode),
      edges: source.edges.map(toFlowEdge),
      meta: metaOf(source),
      past: [],
      future: [],
      issues: validateWorkflow(source),
      saveStatus: 'saved' as const,
      conflict: null,
    });

    return {
      ...contentOf(document),
      changeCount: 0,

      toDocument: () => {
        const { name, nodes, edges, meta } = get();
        return {
          schemaVersion: 1,
          ...meta,
          // A workflow being renamed may be empty for a moment. Storage requires a name.
          name: name.trim() || '—',
          ...toGraph(nodes, edges),
        };
      },
      load: (source) => {
        lastGroup = null;
        set(contentOf(source));
      },
      rename: (name) => commit({ name: name.slice(0, 120) }, 'name'),

      addNode: (kind, name, at, from) => {
        const node = toFlowNode(createNode(kind, name, at));
        const nodes = [...withSelection(get().nodes, new Set()), { ...node, selected: true }];
        const request = from && { ...from, target: node.id };
        const canConnect =
          request && checkConnection(toGraph(nodes, get().edges), request) === null;
        commit({
          nodes,
          ...(canConnect && {
            edges: [...get().edges, toFlowEdge({ id: createId('edge'), ...request })],
          }),
        });
        return node.id;
      },

      updateNode: (id, field, { name, config }) =>
        commit(
          {
            nodes: get().nodes.map((node) =>
              node.id === id
                ? {
                    ...node,
                    data: {
                      name: name ?? node.data.name,
                      config: { ...node.data.config, ...config },
                    },
                  }
                : node,
            ),
          },
          `${id}:${field}`,
        ),

      connect: (request) => {
        const { nodes, edges } = get();
        const problem = checkConnection(toGraph(nodes, edges), request);
        if (!problem)
          commit({ edges: [...edges, toFlowEdge({ id: createId('edge'), ...request })] });
        return problem;
      },
      disconnect: (edgeId) => commit({ edges: get().edges.filter((edge) => edge.id !== edgeId) }),

      insert: (graph, offset) => {
        const copy = cloneGraph(graph, offset);
        if (copy.nodes.length === 0) return;
        commit({
          nodes: [
            ...withSelection(get().nodes, new Set()),
            ...copy.nodes.map((node) => ({ ...toFlowNode(node), selected: true })),
          ],
          edges: [...get().edges, ...copy.edges.map(toFlowEdge)],
        });
      },

      removeSelection: () => {
        const { nodes, edges } = get();
        const removed = new Set(nodes.flatMap((node) => (node.selected ? [node.id] : [])));
        const keptEdges = edges.filter(
          (edge) => !edge.selected && !removed.has(edge.source) && !removed.has(edge.target),
        );
        if (removed.size > 0 || keptEdges.length < edges.length) {
          commit({ nodes: nodes.filter((node) => !removed.has(node.id)), edges: keptEdges });
        }
        return removed.size;
      },

      select: (ids) =>
        set((state) => ({
          nodes: withSelection(state.nodes, new Set(ids)),
          edges: state.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
        })),
      selection: () => {
        const nodes = get().nodes.filter((node) => node.selected);
        const ids = new Set(nodes.map((node) => node.id));
        const inside = get().edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
        return toGraph(nodes, inside);
      },

      undo: () => travel('past', 'future'),
      redo: () => travel('future', 'past'),

      onNodesChange: (changes) => {
        const nodes = changes.applyTo(get().nodes);
        // A position change outside a drag comes from the arrow keys and is a step of its own.
        const isNudge = !dragOrigin && [...changes].some((change) => change.type === 'position');
        if (isNudge && hasMoved(get().nodes, nodes)) commit({ nodes }, 'nudge');
        else set({ nodes });
      },
      onEdgesChange: (changes) => set((state) => ({ edges: changes.applyTo(state.edges) })),

      // A drag fires dozens of changes. Only its beginning and end matter to the history.
      beginDrag: () => {
        dragOrigin = snapshot();
      },
      endDrag: () => {
        const origin = dragOrigin;
        dragOrigin = null;
        if (!origin || !hasMoved(origin.nodes, get().nodes)) return;
        lastGroup = null;
        set((state) => ({
          past: [...state.past, origin].slice(-HISTORY_LIMIT),
          future: [],
          changeCount: state.changeCount + 1,
        }));
      },
    };
  });
}

function hasMoved(before: readonly FlowNode[], after: readonly FlowNode[]): boolean {
  const positions = new Map(before.map((node) => [node.id, node.position]));
  return after.some(({ id, position }) => {
    const previous = positions.get(id);
    return previous && (previous.x !== position.x || previous.y !== position.y);
  });
}

export type { SourceHandle };
