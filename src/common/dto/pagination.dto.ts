import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 100;

/**
 * Standard list query: ?page=1&limit=20&sort=createdAt:desc
 * Each endpoint validates `sort` against its own allow-list of fields (so clients
 * cannot sort by unindexed or private columns).
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: 20, example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit: number = 20;

  @ApiPropertyOptional({
    description: 'Field and direction, e.g. `createdAt:desc`',
    example: 'createdAt:desc',
  })
  @IsOptional()
  @Matches(/^[a-zA-Z]+:(asc|desc)$/, { message: 'sort must look like field:asc or field:desc' })
  sort?: string;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
  @ApiProperty({ example: 134 }) total: number;
  @ApiProperty({ example: 7 }) totalPages: number;
}

/**
 * Return this from a controller for a paginated list; the response interceptor
 * turns it into `{ success, data: items, meta }`.
 */
export class PaginatedResult<T> {
  constructor(
    readonly items: T[],
    readonly meta: PaginationMetaDto,
  ) {}

  static of<T>(items: T[], total: number, page: number, limit: number): PaginatedResult<T> {
    return new PaginatedResult(items, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  /** Maps items (e.g. entity -> response DTO) while keeping the meta. */
  map<U>(fn: (item: T) => U): PaginatedResult<U> {
    return new PaginatedResult(this.items.map(fn), this.meta);
  }
}
