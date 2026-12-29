import { createNode } from '@/domain/factory';
import type {
  NodeConfig,
  NodeKind,
  SourceHandle,
  WorkflowEdge,
  WorkflowNode,
} from '@/domain/workflow';

/** Valid by default, so each test only spells out what it is about. */
const validConfigs: { [K in NodeKind]: Partial<NodeConfig<K>> } = {
  start: { sampleInput: '{"order":{"total":150,"email":"a@b.co"}}' },
  action: {},
  condition: { rules: [{ id: 'r', field: 'order.total', operator: 'greaterThan', value: '100' }] },
  notification: { recipient: '{{order.email}}', message: 'Hello' },
  delay: {},
  data: { assignments: [{ id: 's', path: 'order.tier', value: 'gold' }] },
  end: {},
};

export function node<K extends NodeKind>(
  id: string,
  kind: K,
  config: Partial<NodeConfig<K>> = {},
): WorkflowNode {
  const base = createNode(kind, id, { x: 0, y: 0 });
  return {
    ...base,
    id,
    config: { ...base.config, ...validConfigs[kind], ...config },
  } as WorkflowNode;
}

/** `edge('a', 'b')` or, from a condition branch, `edge('a:true', 'b')`. */
export function edge(from: string, target: string): WorkflowEdge {
  const [source, sourceHandle = 'out'] = from.split(':') as [string, SourceHandle?];
  return { id: `${from}->${target}`, source, sourceHandle, target };
}
