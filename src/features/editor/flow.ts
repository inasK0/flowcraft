import type { Edge, Node } from '@xyflow/react';
import type {
  NodeConfig,
  NodeKind,
  SourceHandle,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
} from '@/domain/workflow';

/**
 * The canvas library wants its own node shape. This file is the only translation between that
 * shape and the domain, so the engine, storage and exported files never depend on the library.
 */
export type FlowNode = Node<{ name: string; config: NodeConfig }, NodeKind>;
export type FlowEdge = Edge<Record<string, unknown>, 'flow'>;

export const NODE_WIDTH = 216;
export const GRID = 8;

export function toFlowNode({ id, kind, name, position, config }: WorkflowNode): FlowNode {
  return { id, type: kind, position, data: { name, config } };
}

export function toDomainNode({ id, type, position, data }: FlowNode): WorkflowNode {
  return {
    id,
    kind: type,
    name: data.name,
    position: { x: position.x, y: position.y },
    config: data.config,
  } as WorkflowNode;
}

export function toFlowEdge({ id, source, sourceHandle, target }: WorkflowEdge): FlowEdge {
  return { id, type: 'flow', source, sourceHandle, target, targetHandle: 'in' };
}

export function toDomainEdge({ id, source, sourceHandle, target }: FlowEdge): WorkflowEdge {
  return { id, source, sourceHandle: (sourceHandle ?? 'out') as SourceHandle, target };
}

export function toGraph(nodes: readonly FlowNode[], edges: readonly FlowEdge[]): WorkflowGraph {
  return { nodes: nodes.map(toDomainNode), edges: edges.map(toDomainEdge) };
}

/** Below this zoom node names cannot be read. */
const READABLE_ZOOM = 0.7;
/** Close enough to the real height, which is unknown until the nodes have been measured. */
const TYPICAL_HEIGHT = 120;

/**
 * The view a workflow opens with. It shows everything if that stays readable. If not, it keeps a
 * readable zoom and starts at the beginning, because a tiny overview helps nobody.
 */
export function openingViewport(
  nodes: readonly { position: { x: number; y: number } }[],
  canvas: { width: number; height: number },
): { x: number; y: number; zoom: number } {
  if (nodes.length === 0) return { x: 0, y: 0, zoom: 1 };
  const xs = nodes.map((node) => node.position.x);
  const ys = nodes.map((node) => node.position.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) + NODE_WIDTH - left;
  const height = Math.max(...ys) + TYPICAL_HEIGHT - top;

  const fit = Math.min((canvas.width * 0.94) / width, (canvas.height * 0.86) / height, 1);
  const zoom = Math.max(fit, READABLE_ZOOM);
  const margin = 20;
  const spareX = canvas.width - width * zoom;
  return {
    zoom,
    x: (spareX > margin * 2 ? spareX / 2 : margin) - left * zoom,
    y: (canvas.height - height * zoom) / 2 - top * zoom,
  };
}
