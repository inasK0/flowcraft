import {
  Background,
  BackgroundVariant,
  ReactFlow,
  type EdgeTypes,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import { memo, useMemo } from 'react';
import { NODE_KINDS, type WorkflowGraph } from '@/domain/workflow';
import { useNodeStatus } from '../simulation/runStore';
import { FlowEdge } from './FlowEdge';
import { NodeCard } from './NodeCard';
import { toFlowEdge, toFlowNode, type FlowNode } from './flow';

const RecordedNode = memo(function RecordedNode({ id, type, data, selected }: NodeProps<FlowNode>) {
  const status = useNodeStatus(id);
  return <NodeCard kind={type} {...data} selected={selected} status={status} />;
});

const nodeTypes = Object.fromEntries(
  NODE_KINDS.map((kind) => [kind, RecordedNode]),
) as unknown as NodeTypes;
const edgeTypes = { flow: FlowEdge } as unknown as EdgeTypes;

/** Shows a workflow without letting anyone change it. Needs a RunStoreContext around it. */
export function ReadonlyCanvas({ graph, label }: { graph: WorkflowGraph; label: string }) {
  const nodes = useMemo(() => graph.nodes.map(toFlowNode), [graph]);
  const edges = useMemo(() => graph.edges.map(toFlowEdge), [graph]);
  return (
    <ReactFlow
      aria-label={label}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      nodesFocusable={false}
      edgesFocusable={false}
      preventScrolling={false}
      zoomOnScroll={false}
      minZoom={0.1}
      maxZoom={1.5}
      fitView
      fitViewOptions={{ padding: '4%', maxZoom: 1 }}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1.5} color="var(--line)" />
    </ReactFlow>
  );
}
