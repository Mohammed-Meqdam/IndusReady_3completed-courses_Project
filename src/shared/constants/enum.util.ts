/**
 * Shared values are plain `as const` objects instead of TypeScript `enum`s:
 * the runtime value equals the string the API and database use ('STUDENT'),
 * they work with class-validator's @IsEnum() and Swagger's `enum:`, and the
 * derived union type gives compile-time safety.
 */
export type ValueOf<T> = T[keyof T];

/** Lists the values of a constant object, e.g. for validation or Swagger docs. */
export function valuesOf<T extends Record<string, string>>(obj: T): ValueOf<T>[] {
  return Object.values(obj) as ValueOf<T>[];
}
