import {
  acceptsInput,
  sourceHandlesOf,
  type SourceHandle,
  type WorkflowEdge,
  type WorkflowGraph,
} from './workflow';

export type ConnectionRequest = { source: string; sourceHandle: SourceHandle; target: string };
export type ConnectionProblem = 'SELF' | 'INVALID_HANDLE' | 'DUPLICATE' | 'CYCLE';

export function reachableFrom(
  startId: string,
  edges: readonly WorkflowEdge[],
  direction: 'forward' | 'backward' = 'forward',
): Set<string> {
  const [from, to] =
    direction === 'forward' ? (['source', 'target'] as const) : (['target', 'source'] as const);
  const neighbours = new Map<string, string[]>();
  for (const edge of edges) {
    const known = neighbours.get(edge[from]);
    if (known) known.push(edge[to]);
    else neighbours.set(edge[from], [edge[to]]);
  }
  const seen = new Set([startId]);
  const stack = [startId];
  while (stack.length > 0) {
    for (const next of neighbours.get(stack.pop()!) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return seen;
}

/** Returns why a connection is not allowed, or null when it is fine. */
export function checkConnection(
  graph: Pick<WorkflowGraph, 'edges'> & {
    nodes: readonly { id: string; kind: WorkflowGraph['nodes'][number]['kind'] }[];
  },
  request: ConnectionRequest,
): ConnectionProblem | null {
  if (request.source === request.target) return 'SELF';
  const source = graph.nodes.find((node) => node.id === request.source);
  const target = graph.nodes.find((node) => node.id === request.target);
  if (!source || !target || !acceptsInput(target.kind)) return 'INVALID_HANDLE';
  if (!sourceHandlesOf(source.kind).includes(request.sourceHandle)) return 'INVALID_HANDLE';
  const isDuplicate = graph.edges.some(
    (edge) =>
      edge.source === request.source &&
      edge.sourceHandle === request.sourceHandle &&
      edge.target === request.target,
  );
  if (isDuplicate) return 'DUPLICATE';
  // The new edge closes a loop exactly when the target can already reach the source.
  return reachableFrom(request.target, graph.edges).has(request.source) ? 'CYCLE' : null;
}

/**
 * Kahn's algorithm. Ties are broken by id, so the same graph always yields the same order.
 * Nodes left over after the sort are part of, or behind, a cycle.
 */
export function topologicalSort(
  nodeIds: readonly string[],
  edges: readonly WorkflowEdge[],
): { order: string[]; cyclic: string[] } {
  const incoming = new Map(nodeIds.map((id) => [id, 0]));
  for (const edge of edges) incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);

  const ready = nodeIds.filter((id) => incoming.get(id) === 0).sort();
  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    order.push(id);
    for (const edge of edges) {
      if (edge.source !== id) continue;
      const remaining = incoming.get(edge.target)! - 1;
      incoming.set(edge.target, remaining);
      if (remaining === 0) ready.push(edge.target);
    }
    ready.sort();
  }
  const sorted = new Set(order);
  return { order, cyclic: nodeIds.filter((id) => !sorted.has(id)) };
}
