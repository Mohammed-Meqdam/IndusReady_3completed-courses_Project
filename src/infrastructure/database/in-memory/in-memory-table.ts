import { randomUUID } from 'node:crypto';
import { BaseEntity, CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { deepClone } from './deep-clone';

/**
 * One "table" of the in-memory database. Records are stored and returned as
 * deep copies (deepClone): callers can never mutate stored data by
 * accident, which matches how a real database behaves and keeps the in-memory
 * and Prisma repositories behaviourally identical.
 *
 * Unique constraints (e.g. email) are enforced by the repositories that need them,
 * mirroring the database constraints listed in docs/db-requirements.md.
 */
export class InMemoryTable<T extends BaseEntity> {
  private readonly rows = new Map<string, T>();

  insert(input: CreateInput<T>): T {
    const now = new Date();
    const row = { ...input, id: input.id ?? randomUUID(), createdAt: now, updatedAt: now } as T;
    if (this.rows.has(row.id)) {
      throw new Error(`Duplicate primary key ${row.id}`);
    }
    this.rows.set(row.id, deepClone(row));
    return deepClone(row);
  }

  findById(id: string): T | null {
    const row = this.rows.get(id);
    return row ? deepClone(row) : null;
  }

  findOne(predicate: (row: T) => boolean): T | null {
    for (const row of this.rows.values()) {
      if (predicate(row)) return deepClone(row);
    }
    return null;
  }

  findMany(predicate: (row: T) => boolean = () => true): T[] {
    return [...this.rows.values()].filter(predicate).map((row) => deepClone(row));
  }

  /** Filter, sort and slice in one go, like a SQL WHERE / ORDER BY / LIMIT / OFFSET. */
  findPage(predicate: (row: T) => boolean, request: PageRequest<T>): PageResult<T> {
    const matches = [...this.rows.values()].filter(predicate);
    const { sort, page, limit } = request;
    if (sort) {
      const dir = sort.direction === 'asc' ? 1 : -1;
      matches.sort((a, b) => compare(a[sort.field], b[sort.field]) * dir);
    }
    const start = (page - 1) * limit;
    return {
      items: matches.slice(start, start + limit).map((row) => deepClone(row)),
      total: matches.length,
      page,
      limit,
    };
  }

  count(predicate: (row: T) => boolean = () => true): number {
    let n = 0;
    for (const row of this.rows.values()) if (predicate(row)) n++;
    return n;
  }

  /** Returns the updated row, or null if it doesn't exist. */
  update(id: string, patch: UpdateInput<T>): T | null {
    const current = this.rows.get(id);
    if (!current) return null;
    const updated = { ...current, ...patch, id, updatedAt: new Date() } as T;
    this.rows.set(id, deepClone(updated));
    return deepClone(updated);
  }

  /** Returns true if a row was deleted. */
  delete(id: string): boolean {
    return this.rows.delete(id);
  }

  clear(): void {
    this.rows.clear();
  }
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1; // nulls last, like Postgres ASC
  if (b === null || b === undefined) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') return a.localeCompare(b);
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return 0; // arrays/objects are not sortable fields
}
