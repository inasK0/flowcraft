import { describe, expect, it } from 'vitest';
import type { WorkflowGraph } from '@/domain/workflow';
import { edge, node } from '@/test/graph';
import { compile, createRun, runToEnd, step, stop } from './engine';
import type { RunState } from './types';

function plan(graph: WorkflowGraph) {
  const result = compile(graph);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.plan;
}

const run = (graph: WorkflowGraph) => runToEnd(plan(graph));
const started = (state: RunState) =>
  state.events.filter((event) => event.code === 'NODE_STARTED').map((event) => event.nodeId);
const codes = (state: RunState) => state.events.map((event) => event.code);

const branching = (total: number): WorkflowGraph => ({
  nodes: [
    node('start', 'start', { sampleInput: JSON.stringify({ order: { total, email: 'a@b.co' } }) }),
    node('check', 'condition'),
    node('big', 'data'),
    node('small', 'data'),
    node('merge', 'notification'),
    node('end', 'end'),
  ],
  edges: [
    edge('start', 'check'),
    edge('check:true', 'big'),
    edge('check:false', 'small'),
    edge('big', 'merge'),
    edge('small', 'merge'),
    edge('merge', 'end'),
  ],
});

describe('compile', () => {
  it('refuses a workflow with errors', () => {
    const result = compile({ nodes: [node('start', 'start')], edges: [] });
    expect(result.ok).toBe(false);
  });

  it('leaves unreachable nodes out, so a node they point to does not wait for them', () => {
    const state = run({
      nodes: [node('start', 'start'), node('orphan', 'delay'), node('end', 'end')],
      edges: [edge('start', 'end'), edge('orphan', 'end')],
    });
    expect(state.status).toBe('succeeded');
    expect(started(state)).toEqual(['start', 'end']);
  });
});

describe('branching', () => {
  it.each([
    [150, 'big', 'small'],
    [50, 'small', 'big'],
  ])('with a total of %i runs "%s" and skips "%s"', (total, taken, skipped) => {
    const state = run(branching(total));
    expect(started(state)).toEqual(['start', 'check', taken, 'merge', 'end']);
    expect(state.nodeStatuses).toMatchObject({ [taken]: 'succeeded', [skipped]: 'skipped' });
    expect(state.status).toBe('succeeded');
  });

  it('skips a whole chain behind the branch that was not taken', () => {
    const state = run({
      nodes: [
        node('start', 'start'),
        node('check', 'condition'),
        node('a', 'data'),
        node('b', 'data'),
        node('b2', 'data'),
        node('end', 'end'),
      ],
      edges: [
        edge('start', 'check'),
        edge('check:true', 'a'),
        edge('check:false', 'b'),
        edge('b', 'b2'),
        edge('b2', 'end'),
        edge('a', 'end'),
      ],
    });
    expect(state.nodeStatuses).toMatchObject({ b: 'skipped', b2: 'skipped', end: 'succeeded' });
  });

  it('runs a node once when both branches lead straight to it', () => {
    const state = run({
      nodes: [node('start', 'start'), node('check', 'condition'), node('end', 'end')],
      edges: [edge('start', 'check'), edge('check:true', 'end'), edge('check:false', 'end')],
    });
    expect(started(state)).toEqual(['start', 'check', 'end']);
  });

  it('reports when the chosen branch leads nowhere', () => {
    const state = run({
      nodes: [node('start', 'start'), node('check', 'condition'), node('end', 'end')],
      edges: [edge('start', 'check'), edge('check:false', 'end')],
    });
    expect(state.status).toBe('succeeded');
    expect(codes(state)).toContain('PATH_ENDED');
    expect(state.nodeStatuses.end).toBe('skipped');
  });
});

describe('virtual time', () => {
  const parallel: WorkflowGraph = {
    nodes: [
      node('start', 'start'),
      node('slow', 'delay', { amount: 2, unit: 'days' }),
      node('fast', 'delay', { amount: 1, unit: 'hours' }),
      node('afterFast', 'data'),
      node('end', 'end'),
    ],
    edges: [
      edge('start', 'slow'),
      edge('start', 'fast'),
      edge('fast', 'afterFast'),
      edge('afterFast', 'end'),
      edge('slow', 'end'),
    ],
  };

  it('advances the clock without waiting, and lets branches overlap', () => {
    const state = run(parallel);
    const finished = state.events
      .filter((event) => ['DELAY_ELAPSED', 'DATA_UPDATED', 'END_REACHED'].includes(event.code))
      .map((event) => [event.nodeId, event.at]);
    expect(finished).toEqual([
      ['fast', 3_600_000],
      ['afterFast', 3_600_000],
      ['slow', 172_800_000],
      ['end', 172_800_000],
    ]);
  });

  it('is deterministic, whatever order the nodes and edges were created in', () => {
    const shuffled = { nodes: parallel.nodes.toReversed(), edges: parallel.edges.toReversed() };
    expect(run(shuffled).events).toEqual(run(parallel).events);
  });
});

describe('failures', () => {
  const withAction = (onError: 'stop' | 'continue'): WorkflowGraph => ({
    nodes: [
      node('start', 'start'),
      node('call', 'action', { outcome: 'failure', onError, saveAs: 'payment' }),
      node('end', 'end'),
    ],
    edges: [edge('start', 'call'), edge('call', 'end')],
  });

  it('stops the run by default', () => {
    const state = run(withAction('stop'));
    expect(state.status).toBe('failed');
    expect(state.nodeStatuses).toEqual({ start: 'succeeded', call: 'failed' });
    expect(codes(state).slice(-2)).toEqual(['NODE_FAILED', 'RUN_FAILED']);
  });

  it('carries on when the node is told to, and records the failure in the data', () => {
    const state = run(withAction('continue'));
    expect(state.status).toBe('succeeded');
    expect(state.nodeStatuses).toMatchObject({ call: 'failed', end: 'succeeded' });
    expect(state.data.payment).toEqual({ failed: true });
  });

  it('fails when a message uses a variable that does not exist', () => {
    const state = run({
      nodes: [
        node('start', 'start'),
        node('mail', 'notification', { message: 'Hi {{customer.name}}' }),
        node('end', 'end'),
      ],
      edges: [edge('start', 'mail'), edge('mail', 'end')],
    });
    expect(state.status).toBe('failed');
    expect(state.events.find((event) => event.code === 'NODE_FAILED')).toMatchObject({
      failure: 'VARIABLE_NOT_FOUND',
      params: { path: 'customer.name' },
    });
  });
});

describe('stop', () => {
  it('ends the run, marks running nodes and ignores further steps', () => {
    const current = plan(branching(150));
    let state = createRun(current);
    state = step(current, state);
    expect(state.nodeStatuses.start).toBe('running');
    state = stop(state);
    expect(state).toMatchObject({ status: 'stopped', nodeStatuses: { start: 'stopped' } });
    expect(step(current, state)).toBe(state);
  });

  it('never mutates an earlier state', () => {
    const current = plan(branching(150));
    const first = createRun(current);
    const copy = structuredClone(first);
    step(current, step(current, first));
    expect(first).toEqual(copy);
  });
});

it('passes data written by one node to the next', () => {
  const state = run({
    nodes: [
      node('start', 'start'),
      node('set', 'data', {
        assignments: [
          { id: '1', path: 'order.discount', value: '10' },
          { id: '2', path: 'summary', value: '{{order.total}} minus {{order.discount}}' },
        ],
      }),
      node('end', 'end', { result: '{{summary}}' }),
    ],
    edges: [edge('start', 'set'), edge('set', 'end')],
  });
  expect(state.data.order).toMatchObject({ total: 150, discount: 10 });
  expect(state.events.find((event) => event.code === 'END_REACHED')?.params).toEqual({
    result: '150 minus 10',
  });
});
