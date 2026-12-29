import * as z from 'zod';
import type { JsonObject, JsonValue } from '@/lib/json';
import {
  NODE_KINDS,
  workflowSchema,
  type SourceHandle,
  type WorkflowEdge,
  type WorkflowNode,
} from '@/domain/workflow';

export const EVENT_CODES = [
  'RUN_STARTED',
  'NODE_STARTED',
  'INPUT_LOADED',
  'ACTION_SIMULATED',
  'CONDITION_EVALUATED',
  'NOTIFICATION_SIMULATED',
  'DELAY_ELAPSED',
  'DATA_UPDATED',
  'END_REACHED',
  'NODE_SKIPPED',
  'PATH_ENDED',
  'NODE_FAILED',
  'FAILURE_IGNORED',
  'RUN_SUCCEEDED',
  'RUN_FAILED',
  'RUN_STOPPED',
] as const;
export type EventCode = (typeof EVENT_CODES)[number];

export const FAILURE_CODES = [
  'SIMULATED_FAILURE',
  'VARIABLE_NOT_FOUND',
  'NOT_A_NUMBER',
  'INVALID_CONFIG',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

const paramsSchema = z.record(z.string(), z.union([z.string(), z.number()]));

export const eventSchema = z.object({
  seq: z.number().int(),
  /** Virtual milliseconds since the run started. */
  at: z.number(),
  level: z.enum(['info', 'success', 'warning', 'error']),
  code: z.enum(EVENT_CODES),
  failure: z.enum(FAILURE_CODES).optional(),
  nodeId: z.string().optional(),
  nodeName: z.string().optional(),
  nodeKind: z.enum(NODE_KINDS).optional(),
  params: paramsSchema.optional(),
  detail: z.json().optional(),
});
export type ExecutionEvent = z.infer<typeof eventSchema>;

export const FINISHED_STATUSES = ['succeeded', 'failed', 'stopped'] as const;
export type FinishedStatus = (typeof FINISHED_STATUSES)[number];
export type RunStatus = 'running' | FinishedStatus;

export const NODE_STATUSES = ['running', 'succeeded', 'failed', 'skipped', 'stopped'] as const;
export type NodeStatus = (typeof NODE_STATUSES)[number];

export const executionSchema = z.object({
  id: z.string(),
  workflowId: z.string(),
  workflowName: z.string(),
  isSample: z.boolean().default(false),
  status: z.enum(FINISHED_STATUSES),
  startedAt: z.iso.datetime(),
  /** How long the workflow would have taken for real, according to the virtual clock. */
  virtualDuration: z.number(),
  nodeStatuses: z.record(z.string(), z.enum(NODE_STATUSES)),
  events: z.array(eventSchema),
  /** The workflow as it was when it ran. Later edits must not rewrite history. */
  snapshot: workflowSchema,
});
export type ExecutionRecord = z.infer<typeof executionSchema>;

/** A validated workflow, indexed for execution. Contains only nodes the start can reach. */
export type ExecutionPlan = {
  startId: string;
  nodes: Readonly<Record<string, WorkflowNode>>;
  outgoing: Readonly<Record<string, readonly WorkflowEdge[]>>;
  incoming: Readonly<Record<string, readonly WorkflowEdge[]>>;
  /** Topological rank, the tie-breaker when two nodes are due at the same virtual time. */
  rank: Readonly<Record<string, number>>;
};

export type QueueItem = { nodeId: string; at: number; phase: 'start' | 'finish' };

export type RunState = {
  status: RunStatus;
  clock: number;
  data: JsonObject;
  queue: readonly QueueItem[];
  nodeStatuses: Readonly<Record<string, NodeStatus>>;
  edgeStates: Readonly<Record<string, 'taken' | 'skipped'>>;
  events: readonly ExecutionEvent[];
};

/** What running one node produced. Executors return this and never touch the run state. */
export type NodeOutcome =
  | {
      ok: true;
      code: EventCode;
      handle: SourceHandle | null;
      data?: JsonObject;
      params?: Record<string, string | number>;
      detail?: JsonValue;
    }
  | {
      ok: false;
      failure: FailureCode;
      params?: Record<string, string | number>;
      /** Present when the node is configured to carry on after a failure. */
      recoverWith?: JsonObject;
    };
