import { BaseEntity } from '@shared/interfaces';
import { InMemoryTable } from './in-memory-table';

interface Item extends BaseEntity {
  name: string;
  score: number;
  tags: string[];
}

describe('InMemoryTable', () => {
  let table: InMemoryTable<Item>;

  beforeEach(() => {
    table = new InMemoryTable<Item>();
  });

  it('assigns a UUID and timestamps on insert', () => {
    const row = table.insert({ name: 'a', score: 1, tags: [] });
    expect(row.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.updatedAt).toEqual(row.createdAt);
  });

  it('returns copies, so callers cannot mutate stored rows', () => {
    const row = table.insert({ name: 'a', score: 1, tags: ['x'] });
    row.tags.push('mutated');
    row.name = 'changed';
    expect(table.findById(row.id)).toMatchObject({ name: 'a', tags: ['x'] });
  });

  it('rejects a duplicate primary key', () => {
    table.insert({ id: 'same', name: 'a', score: 1, tags: [] });
    expect(() => table.insert({ id: 'same', name: 'b', score: 2, tags: [] })).toThrow();
  });

  it('updates fields and bumps updatedAt, returning null for unknown ids', async () => {
    const row = table.insert({ name: 'a', score: 1, tags: [] });
    await new Promise((r) => setTimeout(r, 5));
    const updated = table.update(row.id, { score: 5 });
    expect(updated).toMatchObject({ name: 'a', score: 5 });
    expect(updated!.updatedAt.getTime()).toBeGreaterThan(row.updatedAt.getTime());
    expect(table.update('missing', { score: 1 })).toBeNull();
  });

  it('filters, sorts and paginates', () => {
    for (let i = 1; i <= 25; i++) table.insert({ name: `n${i}`, score: i, tags: [] });

    const page = table.findPage((r) => r.score % 2 === 0, {
      page: 2,
      limit: 5,
      sort: { field: 'score', direction: 'desc' },
    });

    expect(page.total).toBe(12);
    expect(page.items.map((r) => r.score)).toEqual([14, 12, 10, 8, 6]);
  });

  it('counts and deletes', () => {
    const a = table.insert({ name: 'a', score: 1, tags: [] });
    table.insert({ name: 'b', score: 2, tags: [] });
    expect(table.count()).toBe(2);
    expect(table.delete(a.id)).toBe(true);
    expect(table.delete(a.id)).toBe(false);
    expect(table.count((r) => r.name === 'a')).toBe(0);
  });
});
