import { isJsonObject, parseJson, parseJsonObject, type JsonObject } from '@/lib/json';
import { getPath, isValidPath, listPaths, setPath } from '@/lib/path';
import { reachableFrom, topologicalSort } from './graph';
import { templatePaths } from './template';
import {
  UNARY_OPERATORS,
  acceptsInput,
  sourceHandlesOf,
  type WorkflowGraph,
  type WorkflowNode,
} from './workflow';

export type IssueCode =
  // Graph
  | 'EMPTY_WORKFLOW'
  | 'NO_START'
  | 'MULTIPLE_STARTS'
  | 'CYCLE'
  | 'UNREACHABLE'
  | 'MISSING_OUTPUT'
  | 'BRANCH_NOT_CONNECTED'
  // Configuration
  | 'REQUIRED'
  | 'INVALID_JSON'
  | 'INVALID_URL'
  | 'INVALID_NUMBER'
  | 'INVALID_PATH'
  | 'NO_RULES'
  | 'NO_ASSIGNMENTS'
  | 'UNKNOWN_VARIABLE';

/**
 * Issues carry a code and parameters, never a sentence. The UI translates them, so switching the
 * language also translates problems that are already on screen.
 */
export type Issue = {
  code: IssueCode;
  severity: 'error' | 'warning';
  nodeId?: string;
  /** Path of the field inside `config` (or `name`), used to show the message beside its input. */
  field?: string;
  params?: Record<string, string>;
};

type FieldProblem = Pick<Issue, 'code' | 'field'>;

/** Rules that need nothing but the node itself. */
export function validateNodeConfig(node: WorkflowNode): FieldProblem[] {
  const problems: FieldProblem[] = [];
  const add = (field: string, code: IssueCode) => problems.push({ field, code });
  const required = (field: string, value: string) => {
    if (value.trim() === '') add(field, 'REQUIRED');
    return value.trim() !== '';
  };

  required('name', node.name);

  switch (node.kind) {
    case 'start':
      if (!parseJsonObject(node.config.sampleInput).ok) add('sampleInput', 'INVALID_JSON');
      break;
    case 'action':
      if (required('url', node.config.url) && !isHttpUrl(node.config.url))
        add('url', 'INVALID_URL');
      if (!parseJson(node.config.response).ok) add('response', 'INVALID_JSON');
      if (required('saveAs', node.config.saveAs) && !isValidPath(node.config.saveAs)) {
        add('saveAs', 'INVALID_PATH');
      }
      break;
    case 'condition':
      if (node.config.rules.length === 0) add('rules', 'NO_RULES');
      node.config.rules.forEach((rule, index) => {
        if (required(`rules.${index}.field`, rule.field) && !isValidPath(rule.field)) {
          add(`rules.${index}.field`, 'INVALID_PATH');
        }
        if (!UNARY_OPERATORS.has(rule.operator)) required(`rules.${index}.value`, rule.value);
      });
      break;
    case 'notification':
      required('recipient', node.config.recipient);
      required('message', node.config.message);
      break;
    case 'delay':
      if (!Number.isFinite(node.config.amount) || node.config.amount <= 0) {
        add('amount', 'INVALID_NUMBER');
      }
      break;
    case 'data':
      if (node.config.assignments.length === 0) add('assignments', 'NO_ASSIGNMENTS');
      node.config.assignments.forEach((assignment, index) => {
        if (
          required(`assignments.${index}.path`, assignment.path) &&
          !isValidPath(assignment.path)
        ) {
          add(`assignments.${index}.path`, 'INVALID_PATH');
        }
      });
      break;
    case 'end':
      required('result', node.config.result);
      break;
  }
  return problems;
}

/** Placeholders are allowed anywhere in a URL, so they are neutralised before parsing it. */
function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value.replace(/\{\{[^{}]*\}\}/g, 'x'));
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** The data that *could* exist when a node runs: the sample input plus whatever its ancestors write. */
export function dataAvailableAt(graph: WorkflowGraph, nodeId: string): JsonObject {
  const ancestors = reachableFrom(nodeId, graph.edges, 'backward');
  ancestors.delete(nodeId);
  let data: JsonObject = {};
  const upstream = graph.nodes.filter((node) => ancestors.has(node.id));
  for (const node of upstream) {
    if (node.kind !== 'start') continue;
    const sample = parseJsonObject(node.config.sampleInput);
    if (sample.ok) data = { ...data, ...sample.value };
  }
  for (const node of upstream) {
    if (node.kind === 'action' && isValidPath(node.config.saveAs)) {
      const response = parseJson(node.config.response);
      data = setPath(data, node.config.saveAs, response.ok ? response.value : null);
    }
    if (node.kind === 'data') {
      for (const { path, value } of node.config.assignments) {
        if (isValidPath(path)) data = setPath(data, path, value);
      }
    }
  }
  return data;
}

export function availablePathsAt(graph: WorkflowGraph, nodeId: string): string[] {
  return listPaths(dataAvailableAt(graph, nodeId));
}

function variablesUsedBy(node: WorkflowNode): { field: string; path: string }[] {
  const inText = (field: string, text: string) =>
    templatePaths(text).map((path) => ({ field, path }));
  switch (node.kind) {
    case 'action':
      return inText('url', node.config.url);
    case 'notification':
      return [
        ...inText('recipient', node.config.recipient),
        ...inText('message', node.config.message),
      ];
    case 'condition':
      return node.config.rules.flatMap((rule, index) => [
        // Checking whether something exists is the point of the unary operators.
        ...(isValidPath(rule.field) && !UNARY_OPERATORS.has(rule.operator)
          ? [{ field: `rules.${index}.field`, path: rule.field }]
          : []),
        ...inText(`rules.${index}.value`, rule.value),
      ]);
    case 'data':
      return node.config.assignments.flatMap((assignment, index) =>
        inText(`assignments.${index}.value`, assignment.value),
      );
    case 'end':
      return inText('result', node.config.result);
    default:
      return [];
  }
}

/** Checks everything needed to run. Errors block a run, warnings do not. */
export function validateWorkflow(graph: WorkflowGraph): Issue[] {
  if (graph.nodes.length === 0) return [{ code: 'EMPTY_WORKFLOW', severity: 'error' }];

  const issues: Issue[] = [];
  const starts = graph.nodes.filter((node) => node.kind === 'start');
  const start = starts[0];
  if (!start) issues.push({ code: 'NO_START', severity: 'error' });
  for (const extra of starts.slice(1)) {
    issues.push({ code: 'MULTIPLE_STARTS', severity: 'error', nodeId: extra.id });
  }

  const nodeIds = graph.nodes.map((node) => node.id);
  const cyclic = new Set(topologicalSort(nodeIds, graph.edges).cyclic);
  for (const id of cyclic) {
    // Nodes *behind* a loop are also unsortable; report only the ones that can reach themselves.
    const outgoing = graph.edges.filter((edge) => edge.source === id);
    if (outgoing.some((edge) => reachableFrom(edge.target, graph.edges).has(id))) {
      issues.push({ code: 'CYCLE', severity: 'error', nodeId: id });
    }
  }

  const reachable = start ? reachableFrom(start.id, graph.edges) : null;
  for (const node of graph.nodes) {
    if (reachable && !reachable.has(node.id)) {
      // It will never run, so its other problems are noise. Extra starts are reported above.
      if (acceptsInput(node.kind)) {
        issues.push({ code: 'UNREACHABLE', severity: 'warning', nodeId: node.id });
      }
      continue;
    }
    issues.push(...connectionIssues(graph, node));
    for (const problem of validateNodeConfig(node)) {
      issues.push({ ...problem, severity: 'error', nodeId: node.id });
    }
    if (reachable) issues.push(...variableIssues(graph, node));
  }
  return issues;
}

function connectionIssues(graph: WorkflowGraph, node: WorkflowNode): Issue[] {
  const handles = sourceHandlesOf(node.kind);
  const open = handles.filter(
    (handle) =>
      !graph.edges.some((edge) => edge.source === node.id && edge.sourceHandle === handle),
  );
  if (open.length === 0) return [];
  if (open.length === handles.length) {
    return [{ code: 'MISSING_OUTPUT', severity: 'error', nodeId: node.id }];
  }
  return open.map((handle) => ({
    code: 'BRANCH_NOT_CONNECTED',
    severity: 'warning',
    nodeId: node.id,
    params: { branch: handle },
  }));
}

function variableIssues(graph: WorkflowGraph, node: WorkflowNode): Issue[] {
  const used = variablesUsedBy(node);
  if (used.length === 0) return [];
  const data = dataAvailableAt(graph, node.id);
  return used
    .filter(({ path }) => !isKnown(data, path))
    .map(({ field, path }) => ({
      code: 'UNKNOWN_VARIABLE',
      severity: 'warning',
      nodeId: node.id,
      field,
      params: { path },
    }));
}

function isKnown(data: JsonObject, path: string): boolean {
  return isJsonObject(data) && getPath(data, path) !== undefined;
}

export function hasErrors(issues: readonly Issue[]): boolean {
  return issues.some((issue) => issue.severity === 'error');
}
