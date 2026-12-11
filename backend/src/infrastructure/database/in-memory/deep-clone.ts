/**
 * Deep copy for stored rows: plain objects, arrays, Dates and primitives (the only
 * shapes entities use). Not `structuredClone` on purpose: under Jest it returns
 * Dates from another JavaScript realm, so `value instanceof Date` turns false in
 * tests. This version always builds values in the caller's realm.
 */
export function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (Array.isArray(value)) return value.map((item: unknown) => deepClone(item)) as T;

  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    copy[key] = deepClone(item);
  }
  return copy as T;
}
