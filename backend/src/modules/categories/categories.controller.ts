import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  Public,
  Roles,
  CurrentUser,
} from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { CategoriesService } from './categories.service';
import {
  CategoryResponseDto,
  CreateCategoryDto,
  ListCategoriesQueryDto,
  UpdateCategoryDto,
} from './dto/category.dto';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List active categories (industries, focus domains, skills), sorted by name',
  })
  @ApiPaginatedResponse(CategoryResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED')
  async list(@Query() q: ListCategoriesQueryDto): Promise<PaginatedResult<CategoryResponseDto>> {
    return (await this.categories.list(q)).map((c) => CategoryResponseDto.from(c));
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One category' })
  @ApiEnvelopeResponse(CategoryResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED')
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<CategoryResponseDto> {
    return CategoryResponseDto.from(await this.categories.getById(id));
  }

  @Roles(Role.ADMIN)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: create a category (audited)' })
  @ApiEnvelopeResponse(CategoryResponseDto, { status: HttpStatus.CREATED })
  @ApiErrorResponses('VALIDATION_FAILED', 'CONFLICT', 'UNAUTHENTICATED', 'ROLE_NOT_ALLOWED')
  async create(
    @CurrentUser() admin: AuthUser,
    @Body() dto: CreateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return CategoryResponseDto.from(await this.categories.create(dto.type, dto.name, admin.id));
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin: rename or (de)activate a category (there is no delete; audited)',
  })
  @ApiEnvelopeResponse(CategoryResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'CONFLICT',
    'UNAUTHENTICATED',
    'ROLE_NOT_ALLOWED',
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return CategoryResponseDto.from(await this.categories.update(id, dto, admin.id));
  }
}
