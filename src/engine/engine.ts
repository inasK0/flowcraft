import { reachableFrom, topologicalSort } from '@/domain/graph';
import { hasErrors, validateWorkflow, type Issue } from '@/domain/validation';
import type { WorkflowEdge, WorkflowGraph } from '@/domain/workflow';
import { executeNode, virtualDurationOf } from './executors';
import type { ExecutionEvent, ExecutionPlan, QueueItem, RunState } from './types';

/**
 * A discrete-event simulator.
 *
 * `step` is a pure function: state in, next state out. It knows nothing about React, timers or
 * animation, so a run can be paused, replayed, or tested without a browser. The caller chooses how
 * fast to call it, which is why a two-day delay costs no real time.
 */

export function compile(
  graph: WorkflowGraph,
): { ok: true; plan: ExecutionPlan; issues: Issue[] } | { ok: false; issues: Issue[] } {
  const issues = validateWorkflow(graph);
  const start = graph.nodes.find((node) => node.kind === 'start');
  if (hasErrors(issues) || !start) return { ok: false, issues };

  // An unreachable node never settles its outgoing edges. Leaving it in the plan would make a
  // node that joins it with a live path wait forever.
  const reachable = reachableFrom(start.id, graph.edges);
  const nodes = graph.nodes.filter((node) => reachable.has(node.id));
  const edges = graph.edges.filter((edge) => reachable.has(edge.source));
  const { order } = topologicalSort(
    nodes.map((node) => node.id),
    edges,
  );

  const group = (key: 'source' | 'target') =>
    Object.fromEntries(
      nodes.map((node) => [node.id, edges.filter((edge) => edge[key] === node.id)]),
    );
  return {
    ok: true,
    issues,
    plan: {
      startId: start.id,
      nodes: Object.fromEntries(nodes.map((node) => [node.id, node])),
      outgoing: group('source'),
      incoming: group('target'),
      rank: Object.fromEntries(order.map((id, index) => [id, index])),
    },
  };
}

export function createRun(plan: ExecutionPlan): RunState {
  return append(
    {
      status: 'running',
      clock: 0,
      data: {},
      queue: [{ nodeId: plan.startId, at: 0, phase: 'start' }],
      nodeStatuses: {},
      edgeStates: {},
      events: [],
    },
    { level: 'info', code: 'RUN_STARTED' },
  );
}

export function step(plan: ExecutionPlan, state: RunState): RunState {
  if (state.status !== 'running') return state;
  const item = nextItem(plan, state.queue);
  if (!item)
    return append({ ...state, status: 'succeeded' }, { level: 'success', code: 'RUN_SUCCEEDED' });

  const next: RunState = {
    ...state,
    clock: item.at,
    queue: state.queue.filter((queued) => queued !== item),
  };
  return item.phase === 'start' ? startNode(plan, next, item) : finishNode(plan, next, item);
}

export function stop(state: RunState): RunState {
  if (state.status !== 'running') return state;
  return append(
    { ...state, status: 'stopped', queue: [], nodeStatuses: markRunningAsStopped(state) },
    { level: 'warning', code: 'RUN_STOPPED' },
  );
}

/** Runs to the end without pacing. Used by tests and to produce the sample history. */
export function runToEnd(plan: ExecutionPlan): RunState {
  let state = createRun(plan);
  while (state.status === 'running') state = step(plan, state);
  return state;
}

/** Earliest virtual time first, then topological rank. Ranks are unique, so there are no ties. */
function nextItem(plan: ExecutionPlan, queue: readonly QueueItem[]): QueueItem | undefined {
  return [...queue].sort((a, b) => a.at - b.at || plan.rank[a.nodeId]! - plan.rank[b.nodeId]!)[0];
}

function startNode(plan: ExecutionPlan, state: RunState, { nodeId, at }: QueueItem): RunState {
  const node = plan.nodes[nodeId]!;
  return append(
    {
      ...state,
      nodeStatuses: { ...state.nodeStatuses, [nodeId]: 'running' },
      queue: [...state.queue, { nodeId, at: at + virtualDurationOf(node), phase: 'finish' }],
    },
    { level: 'info', code: 'NODE_STARTED', ...describe(plan, nodeId) },
  );
}

function finishNode(plan: ExecutionPlan, state: RunState, { nodeId }: QueueItem): RunState {
  const outcome = executeNode(plan.nodes[nodeId]!, state.data);
  const about = { ...describe(plan, nodeId), ...(outcome.params && { params: outcome.params }) };

  if (outcome.ok) {
    const done = append(
      {
        ...state,
        data: outcome.data ?? state.data,
        nodeStatuses: { ...state.nodeStatuses, [nodeId]: 'succeeded' },
      },
      {
        level: 'success',
        code: outcome.code,
        ...about,
        ...(outcome.detail !== undefined && { detail: outcome.detail }),
      },
    );
    return leaveNode(plan, done, nodeId, outcome.handle);
  }

  const failed = append(
    { ...state, nodeStatuses: { ...state.nodeStatuses, [nodeId]: 'failed' } },
    { level: 'error', code: 'NODE_FAILED', failure: outcome.failure, ...about },
  );
  if (outcome.recoverWith) {
    const recovered = append(
      { ...failed, data: outcome.recoverWith },
      { level: 'warning', code: 'FAILURE_IGNORED', ...describe(plan, nodeId) },
    );
    return leaveNode(plan, recovered, nodeId, 'out');
  }
  return append(
    { ...failed, status: 'failed', queue: [], nodeStatuses: markRunningAsStopped(failed) },
    { level: 'error', code: 'RUN_FAILED' },
  );
}

function leaveNode(
  plan: ExecutionPlan,
  state: RunState,
  nodeId: string,
  handle: WorkflowEdge['sourceHandle'] | null,
): RunState {
  const outgoing = plan.outgoing[nodeId]!;
  const settled = settleEdges(plan, state, outgoing, (edge) => edge.sourceHandle === handle);
  const isDeadEnd = handle !== null && !outgoing.some((edge) => edge.sourceHandle === handle);
  return isDeadEnd
    ? append(settled, { level: 'warning', code: 'PATH_ENDED', ...describe(plan, nodeId) })
    : settled;
}

/**
 * Marks edges as taken or skipped and wakes the nodes behind them.
 *
 * A node waits until *all* its incoming edges are settled. It runs if at least one was taken, and
 * is skipped otherwise, which in turn skips its own outgoing edges. Without this, the point where
 * two condition branches meet again would wait forever for the branch that was not chosen.
 */
function settleEdges(
  plan: ExecutionPlan,
  initial: RunState,
  edges: readonly WorkflowEdge[],
  isTaken: (edge: WorkflowEdge) => boolean,
): RunState {
  let state = initial;
  const pending = edges.map((edge) => ({ edge, taken: isTaken(edge) }));

  while (pending.length > 0) {
    const { edge, taken } = pending.shift()!;
    const edgeStates = { ...state.edgeStates, [edge.id]: taken ? 'taken' : 'skipped' } as const;
    state = { ...state, edgeStates };

    const incoming = plan.incoming[edge.target]!.map((other) => edgeStates[other.id]);
    if (incoming.includes(undefined)) continue;
    if (incoming.includes('taken')) {
      const item: QueueItem = { nodeId: edge.target, at: state.clock, phase: 'start' };
      state = { ...state, queue: [...state.queue, item] };
    } else {
      state = append(
        { ...state, nodeStatuses: { ...state.nodeStatuses, [edge.target]: 'skipped' } },
        { level: 'info', code: 'NODE_SKIPPED', ...describe(plan, edge.target) },
      );
      pending.push(...plan.outgoing[edge.target]!.map((next) => ({ edge: next, taken: false })));
    }
  }
  return state;
}

function markRunningAsStopped(state: RunState): RunState['nodeStatuses'] {
  return Object.fromEntries(
    Object.entries(state.nodeStatuses).map(([id, status]) => [
      id,
      status === 'running' ? 'stopped' : status,
    ]),
  );
}

function describe(plan: ExecutionPlan, nodeId: string) {
  const { name, kind } = plan.nodes[nodeId]!;
  return { nodeId, nodeName: name, nodeKind: kind };
}

function append(state: RunState, event: Omit<ExecutionEvent, 'seq' | 'at'>): RunState {
  const entry: ExecutionEvent = { seq: state.events.length + 1, at: state.clock, ...event };
  return { ...state, events: [...state.events, entry] };
}
