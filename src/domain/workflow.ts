import * as z from 'zod';

/**
 * The workflow document is the contract between the editor, the engine, storage and exported files.
 * Types are inferred from the Zod schemas, so runtime checks and compile-time types cannot drift.
 *
 * These schemas describe *shape* only. A half-finished node (for example an empty message) is a
 * legal draft that must be saveable; `validation.ts` decides whether a workflow is ready to run.
 */
export const SCHEMA_VERSION = 1;

export const NODE_KINDS = [
  'start',
  'action',
  'condition',
  'notification',
  'delay',
  'data',
  'end',
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;
export const OPERATORS = [
  'equals',
  'notEquals',
  'contains',
  'greaterThan',
  'lessThan',
  'isEmpty',
  'isNotEmpty',
] as const;
export const CHANNELS = ['email', 'sms', 'chat'] as const;
export const DELAY_UNITS = ['seconds', 'minutes', 'hours', 'days'] as const;

export type Operator = (typeof OPERATORS)[number];
export type DelayUnit = (typeof DELAY_UNITS)[number];

export const DELAY_UNIT_MS: Record<DelayUnit, number> = {
  seconds: 1_000,
  minutes: 60_000,
  hours: 3_600_000,
  days: 86_400_000,
};

/** Operators that look only at the field, so they need no comparison value. */
export const UNARY_OPERATORS: ReadonlySet<Operator> = new Set(['isEmpty', 'isNotEmpty']);

const ruleSchema = z.object({
  id: z.string(),
  field: z.string(),
  operator: z.enum(OPERATORS),
  value: z.string(),
});

const assignmentSchema = z.object({ id: z.string(), path: z.string(), value: z.string() });

export const configSchemas = {
  start: z.object({ sampleInput: z.string() }),
  action: z.object({
    method: z.enum(HTTP_METHODS),
    url: z.string(),
    /** What the simulated request does. Chosen by the user: the engine never rolls dice. */
    outcome: z.enum(['success', 'failure']),
    response: z.string(),
    saveAs: z.string(),
    onError: z.enum(['stop', 'continue']),
  }),
  condition: z.object({ match: z.enum(['all', 'any']), rules: z.array(ruleSchema).max(20) }),
  notification: z.object({
    channel: z.enum(CHANNELS),
    recipient: z.string(),
    message: z.string(),
  }),
  delay: z.object({ amount: z.number(), unit: z.enum(DELAY_UNITS) }),
  data: z.object({ assignments: z.array(assignmentSchema).max(20) }),
  end: z.object({ result: z.string() }),
} satisfies Record<NodeKind, z.ZodType>;

export type NodeConfig<K extends NodeKind = NodeKind> = z.infer<(typeof configSchemas)[K]>;
export type ConditionRule = z.infer<typeof ruleSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;

const nodeBase = {
  id: z.string().min(1),
  name: z.string().max(80),
  position: z.object({ x: z.number(), y: z.number() }),
};

export const nodeSchema = z.discriminatedUnion('kind', [
  z.object({ ...nodeBase, kind: z.literal('start'), config: configSchemas.start }),
  z.object({ ...nodeBase, kind: z.literal('action'), config: configSchemas.action }),
  z.object({ ...nodeBase, kind: z.literal('condition'), config: configSchemas.condition }),
  z.object({ ...nodeBase, kind: z.literal('notification'), config: configSchemas.notification }),
  z.object({ ...nodeBase, kind: z.literal('delay'), config: configSchemas.delay }),
  z.object({ ...nodeBase, kind: z.literal('data'), config: configSchemas.data }),
  z.object({ ...nodeBase, kind: z.literal('end'), config: configSchemas.end }),
]);

export const SOURCE_HANDLES = ['out', 'true', 'false'] as const;
export type SourceHandle = (typeof SOURCE_HANDLES)[number];

export const edgeSchema = z.object({
  id: z.string().min(1),
  source: z.string(),
  sourceHandle: z.enum(SOURCE_HANDLES),
  target: z.string(),
});

export type WorkflowNode = z.infer<typeof nodeSchema>;
export type NodeOfKind<K extends NodeKind> = Extract<WorkflowNode, { kind: K }>;
export type WorkflowEdge = z.infer<typeof edgeSchema>;
export type WorkflowGraph = { nodes: WorkflowNode[]; edges: WorkflowEdge[] };

export const workflowSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: z.string().min(1),
    name: z.string().min(1).max(120),
    /** Increases on every save. Storage uses it to detect two tabs editing the same workflow. */
    revision: z.number().int().nonnegative(),
    isSample: z.boolean().default(false),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    nodes: z.array(nodeSchema).max(500),
    edges: z.array(edgeSchema).max(2000),
  })
  .superRefine((doc, ctx) => {
    const kinds = new Map(doc.nodes.map((node) => [node.id, node.kind]));
    if (kinds.size !== doc.nodes.length) {
      ctx.addIssue({ code: 'custom', path: ['nodes'], message: 'Duplicate node id' });
    }
    if (new Set(doc.edges.map((edge) => edge.id)).size !== doc.edges.length) {
      ctx.addIssue({ code: 'custom', path: ['edges'], message: 'Duplicate edge id' });
    }
    doc.edges.forEach((edge, index) => {
      const sourceKind = kinds.get(edge.source);
      if (!sourceKind || !kinds.has(edge.target)) {
        ctx.addIssue({ code: 'custom', path: ['edges', index], message: 'Edge to a missing node' });
      } else if (!sourceHandlesOf(sourceKind).includes(edge.sourceHandle)) {
        ctx.addIssue({ code: 'custom', path: ['edges', index], message: 'Unknown source handle' });
      }
    });
  });

export type WorkflowDocument = z.infer<typeof workflowSchema>;

export function sourceHandlesOf(kind: NodeKind): readonly SourceHandle[] {
  if (kind === 'end') return [];
  return kind === 'condition' ? ['true', 'false'] : ['out'];
}

export function acceptsInput(kind: NodeKind): boolean {
  return kind !== 'start';
}
