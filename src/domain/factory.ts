import { createId } from '@/lib/id';
import {
  SCHEMA_VERSION,
  type NodeConfig,
  type NodeKind,
  type WorkflowDocument,
  type WorkflowGraph,
  type WorkflowNode,
} from './workflow';

const defaultConfigs: { [K in NodeKind]: () => NodeConfig<K> } = {
  start: () => ({
    sampleInput: JSON.stringify(
      { customer: { name: 'Lina Haddad', email: 'lina@example.com' } },
      null,
      2,
    ),
  }),
  action: () => ({
    method: 'POST',
    url: 'https://api.example.com/resource',
    outcome: 'success',
    response: '{\n  "id": 1\n}',
    saveAs: 'result',
    onError: 'stop',
  }),
  condition: () => ({
    match: 'all',
    rules: [{ id: createId('rule'), field: '', operator: 'equals', value: '' }],
  }),
  notification: () => ({ channel: 'email', recipient: '', message: '' }),
  delay: () => ({ amount: 5, unit: 'minutes' }),
  data: () => ({ assignments: [{ id: createId('set'), path: '', value: '' }] }),
  end: () => ({ result: 'Completed' }),
};

export function createNode(
  kind: NodeKind,
  name: string,
  position: { x: number; y: number },
): WorkflowNode {
  // TypeScript cannot correlate `kind` with its config through an index access, hence the cast.
  return {
    id: createId('node'),
    kind,
    name,
    position,
    config: defaultConfigs[kind](),
  } as WorkflowNode;
}

export function createWorkflow(
  name: string,
  graph: WorkflowGraph = { nodes: [], edges: [] },
  options: { isSample?: boolean; now?: Date } = {},
): WorkflowDocument {
  const timestamp = (options.now ?? new Date()).toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: createId('wf'),
    name,
    revision: 0,
    isSample: options.isSample ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
    nodes: graph.nodes,
    edges: graph.edges,
  };
}

/** Copies nodes with fresh ids and rewires the edges between them. Used by paste and duplicate. */
export function cloneGraph(
  graph: WorkflowGraph,
  offset: { x: number; y: number } = { x: 0, y: 0 },
): WorkflowGraph {
  const ids = new Map(graph.nodes.map((node) => [node.id, createId('node')]));
  return {
    nodes: graph.nodes.map((node) => ({
      ...structuredClone(node),
      id: ids.get(node.id)!,
      position: { x: node.position.x + offset.x, y: node.position.y + offset.y },
    })),
    edges: graph.edges.flatMap((edge) => {
      const source = ids.get(edge.source);
      const target = ids.get(edge.target);
      return source && target ? [{ ...edge, id: createId('edge'), source, target }] : [];
    }),
  };
}
