/**
 * Base types shared by every repository interface. Repositories speak in these
 * neutral terms (not Prisma or SQL), so in-memory and Prisma implementations
 * are interchangeable behind the same interface.
 */

/** Every stored entity has a UUID and timestamps. */
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** What callers pass when creating: the repository assigns id and timestamps. */
export type CreateInput<T extends BaseEntity> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
};

/** What callers pass when updating: any subset of the editable fields. */
export type UpdateInput<T extends BaseEntity> = Partial<Omit<T, 'id' | 'createdAt' | 'updatedAt'>>;

export type SortDirection = 'asc' | 'desc';

export interface SortOption<T> {
  field: keyof T & string;
  direction: SortDirection;
}

export interface PageRequest<T> {
  page: number;
  limit: number;
  sort?: SortOption<T>;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
