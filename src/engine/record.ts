import type { WorkflowDocument } from '@/domain/workflow';
import { createId } from '@/lib/id';
import { compile, runToEnd } from './engine';
import type { ExecutionRecord, RunState } from './types';

/** Turns a finished run into something that can be stored. Returns null while it is running. */
export function createRecord(
  workflow: WorkflowDocument,
  state: RunState,
  startedAt: Date,
): ExecutionRecord | null {
  if (state.status === 'running') return null;
  return {
    id: createId('run'),
    workflowId: workflow.id,
    workflowName: workflow.name,
    isSample: workflow.isSample,
    status: state.status,
    startedAt: startedAt.toISOString(),
    virtualDuration: state.clock,
    nodeStatuses: { ...state.nodeStatuses },
    events: [...state.events],
    snapshot: workflow,
  };
}

/** Runs a workflow in one go, without a user interface. */
export function execute(
  workflow: WorkflowDocument,
  startedAt = new Date(),
): ExecutionRecord | null {
  const compiled = compile(workflow);
  return compiled.ok ? createRecord(workflow, runToEnd(compiled.plan), startedAt) : null;
}
