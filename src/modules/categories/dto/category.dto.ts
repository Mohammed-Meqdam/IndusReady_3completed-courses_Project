import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { CategoryType, valuesOf } from '@shared/constants';
import { Category } from '../entities/category.entity';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

export class ListCategoriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: valuesOf(CategoryType), example: CategoryType.SKILL })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;

  @ApiPropertyOptional({ description: 'Case-insensitive part of the name', example: 'script' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class CreateCategoryDto {
  @ApiProperty({ enum: valuesOf(CategoryType), example: CategoryType.SKILL })
  @IsEnum(CategoryType)
  type: CategoryType;

  @ApiProperty({ example: 'TypeScript', minLength: 1, maxLength: 100 })
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'TypeScript', maxLength: 100 })
  @IsOptional()
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'false hides it from lists and new selections',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CategoryResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(CategoryType), example: CategoryType.SKILL }) type: CategoryType;
  @ApiProperty({ example: 'TypeScript' }) name: string;
  @ApiProperty({ example: 'typescript' }) slug: string;
  @ApiProperty({ example: true }) isActive: boolean;

  static from(c: Category): CategoryResponseDto {
    return { id: c.id, type: c.type, name: c.name, slug: c.slug, isActive: c.isActive };
  }
}

/** Compact reference used inside other responses (e.g. a student's skills). */
export class CategoryRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'TypeScript' }) name: string;

  static from(c: Category): CategoryRefDto {
    return { id: c.id, name: c.name };
  }
}
