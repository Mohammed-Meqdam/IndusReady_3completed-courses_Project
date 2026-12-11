import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CategoryType } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Category } from '../entities/category.entity';
import { CategoriesRepository, CategoryFilter } from './categories.repository';

@Injectable()
export class InMemoryCategoriesRepository implements CategoriesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Category>(Tables.CATEGORIES);
  }

  findById(id: string): Promise<Category | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findByIds(ids: string[]): Promise<Category[]> {
    const wanted = new Set(ids);
    return Promise.resolve(this.table.findMany((c) => wanted.has(c.id)));
  }

  findBySlug(type: CategoryType, slug: string): Promise<Category | null> {
    return Promise.resolve(this.table.findOne((c) => c.type === type && c.slug === slug));
  }

  findPage(filter: CategoryFilter, page: PageRequest<Category>): Promise<PageResult<Category>> {
    const search = filter.search?.toLowerCase();
    return Promise.resolve(
      this.table.findPage(
        (c) =>
          (!filter.activeOnly || c.isActive) &&
          (!filter.type || c.type === filter.type) &&
          (!search || c.name.toLowerCase().includes(search)),
        page,
      ),
    );
  }

  async create(input: CreateInput<Category>): Promise<Category> {
    if (await this.findBySlug(input.type, input.slug)) {
      throw new AppError('CONFLICT', `A ${input.type} named like this already exists`);
    }
    return this.table.insert(input);
  }

  async update(id: string, patch: UpdateInput<Category>): Promise<Category | null> {
    const current = this.table.findById(id);
    if (current && patch.slug && patch.slug !== current.slug) {
      const clash = await this.findBySlug(current.type, patch.slug);
      if (clash) throw new AppError('CONFLICT', `A ${current.type} named like this already exists`);
    }
    return this.table.update(id, patch);
  }
}
