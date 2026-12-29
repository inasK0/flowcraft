import { describe, expect, it } from 'vitest';
import { edge, node } from '@/test/graph';
import { checkConnection } from './graph';
import { availablePathsAt, hasErrors, validateWorkflow } from './validation';
import type { WorkflowGraph } from './workflow';

const summary = (graph: WorkflowGraph) =>
  validateWorkflow(graph).map((issue) =>
    [issue.code, issue.nodeId, issue.field].filter(Boolean).join(' '),
  );

const valid: WorkflowGraph = {
  nodes: [node('start', 'start'), node('mail', 'notification'), node('end', 'end')],
  edges: [edge('start', 'mail'), edge('mail', 'end')],
};

describe('validateWorkflow', () => {
  it('accepts a complete workflow', () => {
    expect(validateWorkflow(valid)).toEqual([]);
  });

  it('reports an empty workflow once', () => {
    expect(summary({ nodes: [], edges: [] })).toEqual(['EMPTY_WORKFLOW']);
  });

  it('requires exactly one start', () => {
    expect(summary({ nodes: [node('end', 'end')], edges: [] })).toEqual(['NO_START']);
    expect(summary({ ...valid, nodes: [...valid.nodes, node('second', 'start')] })).toEqual([
      'MULTIPLE_STARTS second',
    ]);
  });

  it('finds a node that leads nowhere', () => {
    expect(summary({ ...valid, edges: [edge('start', 'mail')] })).toEqual([
      'MISSING_OUTPUT mail',
      'UNREACHABLE end',
    ]);
  });

  it('warns about an unreachable node without checking its settings', () => {
    const issues = validateWorkflow({
      ...valid,
      nodes: [...valid.nodes, node('lost', 'notification', { message: '' })],
    });
    expect(issues).toEqual([{ code: 'UNREACHABLE', severity: 'warning', nodeId: 'lost' }]);
    expect(hasErrors(issues)).toBe(false);
  });

  it('warns when only one branch of a condition is connected', () => {
    const issues = validateWorkflow({
      nodes: [node('start', 'start'), node('check', 'condition'), node('end', 'end')],
      edges: [edge('start', 'check'), edge('check:true', 'end')],
    });
    expect(issues).toMatchObject([
      { code: 'BRANCH_NOT_CONNECTED', severity: 'warning', params: { branch: 'false' } },
    ]);
  });

  it('reports the nodes of a loop, but not the ones behind it', () => {
    const result = summary({
      nodes: [node('start', 'start'), node('a', 'data'), node('b', 'data'), node('end', 'end')],
      edges: [edge('start', 'a'), edge('a', 'b'), edge('b', 'a'), edge('b', 'end')],
    });
    expect(result).toEqual(['CYCLE a', 'CYCLE b']);
  });

  it.each([
    ['sampleInput', node('n', 'start', { sampleInput: '[1]' }), 'INVALID_JSON n sampleInput'],
    ['url', node('n', 'action', { url: 'ftp://x' }), 'INVALID_URL n url'],
    ['saveAs', node('n', 'action', { saveAs: '__proto__.x' }), 'INVALID_PATH n saveAs'],
    ['message', node('n', 'notification', { message: ' ' }), 'REQUIRED n message'],
    ['amount', node('n', 'delay', { amount: 0 }), 'INVALID_NUMBER n amount'],
    ['rules', node('n', 'condition', { rules: [] }), 'NO_RULES n rules'],
  ])('checks the %s setting', (_, broken, expected) => {
    const nodes =
      broken.kind === 'start'
        ? [broken, node('end', 'end')]
        : [node('start', 'start'), broken, node('end', 'end')];
    const last = broken.kind === 'condition' ? 'n:true' : 'n';
    const edges = [...(broken.kind === 'start' ? [] : [edge('start', 'n')]), edge(last, 'end')];
    expect(summary({ nodes, edges })).toContain(expected);
  });

  it('warns about variables that no earlier node provides', () => {
    const issues = validateWorkflow({
      ...valid,
      nodes: valid.nodes.map((item) =>
        item.id === 'mail' ? node('mail', 'notification', { message: '{{order.nope}}' }) : item,
      ),
    });
    expect(issues).toMatchObject([
      { code: 'UNKNOWN_VARIABLE', field: 'message', params: { path: 'order.nope' } },
    ]);
  });
});

it('suggests only the variables written before a node', () => {
  const graph: WorkflowGraph = {
    nodes: [node('start', 'start'), node('set', 'data'), node('end', 'end')],
    edges: [edge('start', 'set'), edge('set', 'end')],
  };
  expect(availablePathsAt(graph, 'set')).toEqual(['order', 'order.total', 'order.email']);
  expect(availablePathsAt(graph, 'end')).toContain('order.tier');
});

describe('checkConnection', () => {
  const connect = (source: string, target: string, sourceHandle = 'out' as const) =>
    checkConnection(valid, { source, target, sourceHandle });

  it('allows a new forward connection', () => {
    expect(connect('start', 'end')).toBeNull();
  });

  it.each([
    ['mail', 'mail', 'SELF'],
    ['mail', 'start', 'INVALID_HANDLE'],
    ['end', 'mail', 'INVALID_HANDLE'],
    ['start', 'mail', 'DUPLICATE'],
  ])('rejects %s to %s: %s', (source, target, reason) => {
    expect(connect(source, target)).toBe(reason);
  });

  it('rejects a connection that would close a loop', () => {
    const graph: WorkflowGraph = {
      nodes: [node('start', 'start'), node('a', 'data'), node('b', 'data')],
      edges: [edge('start', 'a'), edge('a', 'b')],
    };
    expect(checkConnection(graph, { source: 'b', sourceHandle: 'out', target: 'a' })).toBe('CYCLE');
  });
});
