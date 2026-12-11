import { CategoryType } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Category } from '../entities/category.entity';

export const CATEGORIES_REPOSITORY = Symbol('CATEGORIES_REPOSITORY');

export interface CategoryFilter {
  type?: CategoryType;
  search?: string;
  activeOnly: boolean;
}

export interface CategoriesRepository {
  findById(id: string): Promise<Category | null>;
  findByIds(ids: string[]): Promise<Category[]>;
  findBySlug(type: CategoryType, slug: string): Promise<Category | null>;
  findPage(filter: CategoryFilter, page: PageRequest<Category>): Promise<PageResult<Category>>;
  /** Throws CONFLICT if (type, slug) already exists (mirrors a unique constraint). */
  create(input: CreateInput<Category>): Promise<Category>;
  update(id: string, patch: UpdateInput<Category>): Promise<Category | null>;
}
