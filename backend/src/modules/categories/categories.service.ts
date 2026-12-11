import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { DomainEvent } from '@shared/events';
import { PaginatedResult } from '@common/dto';
import { CategoryType } from '@shared/constants';
import { SortOption } from '@shared/interfaces';
import { Category } from './entities/category.entity';
import {
  CATEGORIES_REPOSITORY,
  type CategoriesRepository,
} from './repositories/categories.repository';

export interface ListCategoriesInput {
  type?: CategoryType;
  search?: string;
  page: number;
  limit: number;
  includeInactive?: boolean;
}

/** 'Software Engineering' -> 'software-engineering'; also makes names comparable case-insensitively. */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(CATEGORIES_REPOSITORY) private readonly categories: CategoriesRepository,
    private readonly events: DomainEventsPublisher,
  ) {}

  async list(input: ListCategoriesInput): Promise<PaginatedResult<Category>> {
    const sort: SortOption<Category> = { field: 'name', direction: 'asc' };
    const result = await this.categories.findPage(
      { type: input.type, search: input.search, activeOnly: !input.includeInactive },
      { page: input.page, limit: input.limit, sort },
    );
    return PaginatedResult.of(result.items, result.total, result.page, result.limit);
  }

  async getById(id: string): Promise<Category> {
    const category = await this.categories.findById(id);
    if (!category) throw AppError.notFound('Category');
    return category;
  }

  /** `actorId`: the admin making the change (audited, BR-06); null for system use. */
  async create(type: CategoryType, name: string, actorId: string | null = null): Promise<Category> {
    const slug = this.requireSlug(name);
    const created = await this.categories.create({ type, name: name.trim(), slug, isActive: true });
    await this.events.publish(
      DomainEvent.CATEGORY_CREATED,
      { categoryId: created.id, type, name: created.name },
      { actorId },
    );
    return created;
  }

  async update(
    id: string,
    patch: { name?: string; isActive?: boolean },
    actorId: string | null = null,
  ): Promise<Category> {
    const updated = await this.categories.update(id, {
      ...(patch.name !== undefined && {
        name: patch.name.trim(),
        slug: this.requireSlug(patch.name),
      }),
      ...(patch.isActive !== undefined && { isActive: patch.isActive }),
    });
    if (!updated) throw AppError.notFound('Category');
    await this.events.publish(
      DomainEvent.CATEGORY_UPDATED,
      {
        categoryId: id,
        ...(patch.name !== undefined && { name: updated.name }),
        ...(patch.isActive !== undefined && { isActive: patch.isActive }),
      },
      { actorId },
    );
    return updated;
  }

  /**
   * For other modules: checks that every id is an ACTIVE category of `type` and
   * returns them in the given order. Used when a student picks skills, etc.
   */
  async requireActive(ids: string[], type: CategoryType, field: string): Promise<Category[]> {
    const unique = [...new Set(ids)];
    const found = await this.categories.findByIds(unique);
    const byId = new Map(found.map((c) => [c.id, c]));
    const invalid = unique.filter((id) => {
      const c = byId.get(id);
      return !c || c.type !== type || !c.isActive;
    });
    if (invalid.length) {
      throw new AppError(
        'VALIDATION_FAILED',
        undefined,
        invalid.map((id) => ({ field, message: `${id} is not an active ${type} category` })),
      );
    }
    return unique.map((id) => byId.get(id)!);
  }

  /** Lookup without validation, for building responses (inactive ones are still shown). */
  findByIds(ids: string[]): Promise<Category[]> {
    return ids.length ? this.categories.findByIds(ids) : Promise.resolve([]);
  }

  private requireSlug(name: string): string {
    const slug = slugify(name);
    if (!slug) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'name', message: 'name must contain letters or digits' },
      ]);
    }
    return slug;
  }
}
