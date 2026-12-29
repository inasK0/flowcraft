import { memo } from 'react';
import type { WorkflowGraph } from '@/domain/workflow';
import { KIND_STYLE } from './nodeKinds';

const WIDTH = 216;
const HEIGHT = 84;
const PADDING = 40;

/** A light SVG outline of a workflow. Lists can show many without loading the canvas library. */
export const GraphThumbnail = memo(function GraphThumbnail({
  graph,
  className,
}: {
  graph: WorkflowGraph;
  className?: string;
}) {
  if (graph.nodes.length === 0) return <div aria-hidden className={className} />;

  const xs = graph.nodes.map((node) => node.position.x);
  const ys = graph.nodes.map((node) => node.position.y);
  const left = Math.min(...xs) - PADDING;
  const top = Math.min(...ys) - PADDING;
  const width = Math.max(...xs) + WIDTH + PADDING - left;
  const height = Math.max(...ys) + HEIGHT + PADDING - top;
  const positions = new Map(graph.nodes.map((node) => [node.id, node.position]));

  return (
    <svg aria-hidden viewBox={`${left} ${top} ${width} ${height}`} className={className}>
      {graph.edges.map((edge) => {
        const from = positions.get(edge.source);
        const to = positions.get(edge.target);
        if (!from || !to) return null;
        const [x1, y1, x2, y2] = [from.x + WIDTH, from.y + HEIGHT / 2, to.x, to.y + HEIGHT / 2];
        const bend = Math.max(40, Math.abs(x2 - x1) / 2);
        return (
          <path
            key={edge.id}
            d={`M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth={6}
          />
        );
      })}
      {graph.nodes.map((node) => (
        <g key={node.id} transform={`translate(${node.position.x} ${node.position.y})`}>
          <rect
            width={WIDTH}
            height={HEIGHT}
            rx={14}
            fill="var(--raised)"
            stroke="var(--line-strong)"
            strokeWidth={5}
          />
          <rect
            x={18}
            y={HEIGHT / 2 - 16}
            width={32}
            height={32}
            rx={8}
            fill={KIND_STYLE[node.kind].color}
          />
          <rect
            x={66}
            y={HEIGHT / 2 - 7}
            width={110}
            height={14}
            rx={7}
            fill="var(--line-strong)"
          />
        </g>
      ))}
    </svg>
  );
});
