import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponses, ApiPaginatedResponse, CurrentUser, Roles } from '@common/decorators';
import { PaginatedResult, PaginationQueryDto } from '@common/dto';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { SavedOpportunityDto } from './dto/opportunity.dto';
import { SavedOpportunitiesService } from './saved-opportunities.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('students')
@ApiBearerAuth()
@Roles(Role.STUDENT)
@Controller('students/me/saved-opportunities')
export class SavedOpportunitiesController {
  constructor(private readonly saved: SavedOpportunitiesService) {}

  @Get()
  @ApiOperation({ summary: 'My saved listings, most recently saved first (sort is fixed)' })
  @ApiPaginatedResponse(SavedOpportunityDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(
    @CurrentUser() user: AuthUser,
    @Query() q: PaginationQueryDto,
  ): Promise<PaginatedResult<SavedOpportunityDto>> {
    return this.saved.list(user, q.page, q.limit);
  }

  @Put(':opportunityId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Save a published listing (idempotent)' })
  @ApiNoContentResponse({ description: 'Saved' })
  @ApiErrorResponses('NOT_FOUND', 'BUSINESS_RULE_VIOLATION', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  save(
    @CurrentUser() user: AuthUser,
    @Param('opportunityId', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.saved.save(user, id);
  }

  @Delete(':opportunityId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a saved listing (idempotent)' })
  @ApiNoContentResponse({ description: 'Removed (or was not saved)' })
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  unsave(
    @CurrentUser() user: AuthUser,
    @Param('opportunityId', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.saved.unsave(user, id);
  }
}
