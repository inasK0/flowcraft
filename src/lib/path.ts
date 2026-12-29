import { isJsonObject, type JsonObject, type JsonValue } from './json';

const PATH_PATTERN = /^[A-Za-z_][\w-]*(\.[\w-]+)*$/;

/** Keys that could reach Object.prototype if we ever wrote through them. */
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** A dot path such as `customer.address.city`. */
export function isValidPath(path: string): boolean {
  return PATH_PATTERN.test(path) && !path.split('.').some((key) => FORBIDDEN_KEYS.has(key));
}

export function getPath(source: JsonObject, path: string): JsonValue | undefined {
  let current: JsonValue | undefined = source;
  for (const key of path.split('.')) {
    if (Array.isArray(current)) {
      current = key === 'length' ? current.length : current[Number(key)];
    } else if (isJsonObject(current) && Object.hasOwn(current, key)) {
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
}

/** Returns a new object. Only the branches along `path` are copied. */
export function setPath(source: JsonObject, path: string, value: JsonValue): JsonObject {
  if (!isValidPath(path)) throw new Error(`Invalid path: ${path}`);
  const [head, ...rest] = path.split('.') as [string, ...string[]];
  if (rest.length === 0) return { ...source, [head]: value };
  const child = source[head];
  return { ...source, [head]: setPathUnchecked(isJsonObject(child) ? child : {}, rest, value) };
}

function setPathUnchecked(source: JsonObject, keys: string[], value: JsonValue): JsonObject {
  const [head, ...rest] = keys as [string, ...string[]];
  if (rest.length === 0) return { ...source, [head]: value };
  const child = source[head];
  return { ...source, [head]: setPathUnchecked(isJsonObject(child) ? child : {}, rest, value) };
}

/** Lists every readable path in an object, parents before children. */
export function listPaths(source: JsonObject, prefix = ''): string[] {
  return Object.entries(source).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isJsonObject(value) ? [path, ...listPaths(value, path)] : [path];
  });
}
