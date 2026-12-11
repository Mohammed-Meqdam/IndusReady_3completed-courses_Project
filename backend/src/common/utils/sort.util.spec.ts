import { parseSort } from './sort.util';

interface Row {
  name: string;
  createdAt: Date;
  secret: string;
}

describe('parseSort', () => {
  const fallback = { field: 'createdAt', direction: 'desc' } as const;

  it('uses the fallback when no sort is given', () => {
    expect(parseSort<Row>(undefined, ['name', 'createdAt'], fallback)).toEqual(fallback);
  });

  it('parses an allowed field', () => {
    expect(parseSort<Row>('name:asc', ['name', 'createdAt'], fallback)).toEqual({
      field: 'name',
      direction: 'asc',
    });
  });

  it('rejects fields outside the allow-list', () => {
    expect(() => parseSort<Row>('secret:asc', ['name', 'createdAt'], fallback)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_FAILED' }),
    );
  });
});
