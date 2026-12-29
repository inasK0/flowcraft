import { createWorkflow } from '@/domain/factory';
import type { WorkflowDocument } from '@/domain/workflow';
import { execute } from '@/engine/record';
import type { ExecutionRecord } from '@/engine/types';
import type { Language } from '@/i18n';
import { getTemplates } from './templates';

/**
 * What a first-time visitor finds. Everything is labelled "Sample".
 * The run records are not written by hand: the real engine produces them right here.
 */
export function createSamples(language: Language): {
  workflows: WorkflowDocument[];
  executions: ExecutionRecord[];
} {
  const templates = getTemplates(language);
  const sample = (id: string, minutesAgo: number) => {
    const { name, graph } = templates.find((template) => template.id === id)!;
    return createWorkflow(name, graph, {
      isSample: true,
      now: new Date(Date.now() - minutesAgo * 60_000),
    });
  };
  const orders = sample('order-processing', 0);
  const leads = sample('lead-qualification', 1);

  // The same workflow with a payment that is declined, to show what a failure looks like.
  const declined: WorkflowDocument = {
    ...orders,
    nodes: orders.nodes.map((node) =>
      node.kind === 'action' && node.config.saveAs === 'payment'
        ? { ...node, config: { ...node.config, outcome: 'failure' } }
        : node,
    ),
  };

  const runs = [leads, declined, orders].map((workflow, index) =>
    execute(workflow, new Date(Date.now() + index)),
  );
  return { workflows: [orders, leads], executions: runs.filter((run) => run !== null) };
}
