import type { JsonObject, JsonValue } from '@/lib/json';
import { getPath } from '@/lib/path';

const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** Finds the paths used in a text such as `Hi {{customer.name}}`. */
export function templatePaths(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? '');
}

/** The text form of a value, as it appears in messages and comparisons. */
export function toText(value: JsonValue): string {
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
}

/** Plain substitution. There is no expression language and no eval, by design. */
export function renderTemplate(
  text: string,
  data: JsonObject,
): { ok: true; text: string } | { ok: false; missing: string } {
  const missing = templatePaths(text).find((path) => getPath(data, path) === undefined);
  if (missing !== undefined) return { ok: false, missing };
  return {
    ok: true,
    text: text.replace(PLACEHOLDER, (_, path: string) => toText(getPath(data, path)!)),
  };
}
