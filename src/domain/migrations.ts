import { isJsonObject, parseJson, type JsonObject } from '@/lib/json';
import { SCHEMA_VERSION, workflowSchema, type WorkflowDocument } from './workflow';

/**
 * `migrations[n]` upgrades a document from version n to n + 1. Old files are upgraded one step at
 * a time, so each migration only has to know about its direct neighbour.
 */
export type Migrations = Record<number, (document: JsonObject) => JsonObject>;

const migrations: Migrations = {};

export type DocumentError =
  | { code: 'INVALID_JSON' }
  | { code: 'NOT_A_WORKFLOW' }
  | { code: 'NEWER_VERSION'; version: number }
  | { code: 'INVALID_SHAPE'; path: string };

export type DocumentResult =
  { ok: true; document: WorkflowDocument } | { ok: false; error: DocumentError };

export function migrateDocument(
  document: JsonObject,
  steps: Migrations = migrations,
  target: number = SCHEMA_VERSION,
): JsonObject {
  let current = document;
  for (let version = Number(document.schemaVersion); version < target; version += 1) {
    const step = steps[version];
    if (!step) throw new Error(`No migration from schema version ${version}`);
    current = { ...step(current), schemaVersion: version + 1 };
  }
  return current;
}

/** The single entrance for untrusted documents: imported files and anything read from storage. */
export function readDocument(input: unknown): DocumentResult {
  if (!isJsonObject(input) || !Number.isInteger(input.schemaVersion)) {
    return { ok: false, error: { code: 'NOT_A_WORKFLOW' } };
  }
  const version = Number(input.schemaVersion);
  if (version > SCHEMA_VERSION) return { ok: false, error: { code: 'NEWER_VERSION', version } };
  if (version < 1) return { ok: false, error: { code: 'NOT_A_WORKFLOW' } };

  const parsed = workflowSchema.safeParse(migrateDocument(input));
  if (parsed.success) return { ok: true, document: parsed.data };
  const path = parsed.error.issues[0]?.path.join('.') ?? '';
  return { ok: false, error: { code: 'INVALID_SHAPE', path } };
}

export function parseDocument(text: string): DocumentResult {
  const parsed = parseJson(text);
  return parsed.ok ? readDocument(parsed.value) : { ok: false, error: { code: 'INVALID_JSON' } };
}

export function serializeDocument(document: WorkflowDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
