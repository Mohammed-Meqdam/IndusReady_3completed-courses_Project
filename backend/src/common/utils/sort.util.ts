import { AppError } from '@common/errors';
import { SortOption } from '@shared/interfaces';

/**
 * Turns `?sort=createdAt:desc` into a SortOption, accepting only the fields an
 * endpoint allows (clients must not sort by private or unindexed columns).
 */
export function parseSort<T>(
  sort: string | undefined,
  allowed: readonly (keyof T & string)[],
  fallback: SortOption<T>,
): SortOption<T> {
  if (!sort) return fallback;
  const [field, direction] = sort.split(':') as [string, 'asc' | 'desc'];
  if (!allowed.includes(field as keyof T & string)) {
    throw new AppError('VALIDATION_FAILED', undefined, [
      { field: 'sort', message: `sort field must be one of: ${allowed.join(', ')}` },
    ]);
  }
  return { field: field as keyof T & string, direction };
}
