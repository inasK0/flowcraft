export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false };

export function parseJson(text: string): ParseResult<JsonValue> {
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch {
    return { ok: false };
  }
}

export function parseJsonObject(text: string): ParseResult<JsonObject> {
  const parsed = parseJson(text);
  return parsed.ok && isJsonObject(parsed.value)
    ? { ok: true, value: parsed.value }
    : { ok: false };
}
