import { parseJson, parseJsonObject, type JsonObject, type JsonValue } from '@/lib/json';
import { getPath, setPath } from '@/lib/path';
import { renderTemplate } from '@/domain/template';
import {
  DELAY_UNIT_MS,
  type NodeKind,
  type NodeOfKind,
  type WorkflowNode,
} from '@/domain/workflow';
import { evaluateCondition } from './conditions';
import type { NodeOutcome } from './types';

/** How long a node keeps the virtual clock busy. Only delays take time in the simulation. */
export function virtualDurationOf(node: WorkflowNode): number {
  return node.kind === 'delay' ? node.config.amount * DELAY_UNIT_MS[node.config.unit] : 0;
}

const notFound = (path: string): NodeOutcome => ({
  ok: false,
  failure: 'VARIABLE_NOT_FOUND',
  params: { path },
});

/**
 * One pure function per node kind. The mapped type makes a missing executor a compile error, so
 * adding a node kind cannot silently leave it without behaviour.
 */
const executors: {
  [K in NodeKind]: (node: NodeOfKind<K>, data: JsonObject) => NodeOutcome;
} = {
  start: ({ config }) => {
    const input = parseJsonObject(config.sampleInput);
    if (!input.ok) return { ok: false, failure: 'INVALID_CONFIG' };
    return {
      ok: true,
      code: 'INPUT_LOADED',
      handle: 'out',
      data: input.value,
      detail: input.value,
    };
  },

  action: ({ config }, data) => {
    const url = renderTemplate(config.url, data);
    if (!url.ok) return notFound(url.missing);
    const params = { method: config.method, url: url.text };
    if (config.outcome === 'failure') {
      return {
        ok: false,
        failure: 'SIMULATED_FAILURE',
        params,
        ...(config.onError === 'continue' && {
          recoverWith: setPath(data, config.saveAs, { failed: true }),
        }),
      };
    }
    const response = parseJson(config.response);
    if (!response.ok) return { ok: false, failure: 'INVALID_CONFIG' };
    return {
      ok: true,
      code: 'ACTION_SIMULATED',
      handle: 'out',
      data: setPath(data, config.saveAs, response.value),
      params,
      detail: response.value,
    };
  },

  condition: ({ config }, data): NodeOutcome => {
    const result = evaluateCondition(config, data);
    if (!result.ok) return { ok: false, failure: result.failure, params: { path: result.path } };
    const branch = result.passed ? 'true' : 'false';
    return {
      ok: true,
      code: 'CONDITION_EVALUATED',
      handle: branch,
      params: { branch },
      detail: config.rules.map((rule, index) => ({
        field: rule.field,
        operator: rule.operator,
        expected: rule.value,
        actual: getPath(data, rule.field) ?? null,
        passed: result.rules[index] ?? false,
      })),
    };
  },

  notification: ({ config }, data) => {
    const recipient = renderTemplate(config.recipient, data);
    if (!recipient.ok) return notFound(recipient.missing);
    const message = renderTemplate(config.message, data);
    if (!message.ok) return notFound(message.missing);
    return {
      ok: true,
      code: 'NOTIFICATION_SIMULATED',
      handle: 'out',
      params: { channel: config.channel, recipient: recipient.text },
      detail: { recipient: recipient.text, message: message.text },
    };
  },

  delay: ({ config }) => ({
    ok: true,
    code: 'DELAY_ELAPSED',
    handle: 'out',
    params: { amount: config.amount, unit: config.unit },
  }),

  data: ({ config }, data) => {
    let next = data;
    const written: JsonObject = {};
    for (const { path, value } of config.assignments) {
      const rendered = renderTemplate(value, next);
      if (!rendered.ok) return notFound(rendered.missing);
      const literal = toLiteral(rendered.text);
      next = setPath(next, path, literal);
      written[path] = literal;
    }
    return {
      ok: true,
      code: 'DATA_UPDATED',
      handle: 'out',
      data: next,
      params: { count: config.assignments.length },
      detail: written,
    };
  },

  end: ({ config }, data) => {
    const result = renderTemplate(config.result, data);
    if (!result.ok) return notFound(result.missing);
    return { ok: true, code: 'END_REACHED', handle: null, params: { result: result.text } };
  },
};

/** `12`, `true` and `null` typed in a form become real values. Everything else stays text. */
function toLiteral(text: string): JsonValue {
  const parsed = parseJson(text);
  return parsed.ok && typeof parsed.value !== 'object'
    ? parsed.value
    : text === 'null'
      ? null
      : text;
}

export function executeNode(node: WorkflowNode, data: JsonObject): NodeOutcome {
  const execute = executors[node.kind] as (node: WorkflowNode, data: JsonObject) => NodeOutcome;
  return execute(node, data);
}
