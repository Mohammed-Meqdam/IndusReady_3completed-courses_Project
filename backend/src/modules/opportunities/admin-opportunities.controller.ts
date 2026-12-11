import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  CurrentUser,
  Roles,
} from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { parseSort } from '@common/utils/sort.util';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import {
  AdminListOpportunitiesQueryDto,
  ModerateOpportunityDto,
  OpportunityResponseDto,
  OpportunitySummaryDto,
} from './dto/opportunity.dto';
import { Opportunity } from './entities/opportunity.entity';
import { OpportunitiesService } from './opportunities.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

/** Listing moderation. Lives here because it changes listing data. */
@ApiTags('admin: opportunities')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/opportunities')
export class AdminOpportunitiesController {
  constructor(private readonly opportunities: OpportunitiesService) {}

  @Get()
  @ApiOperation({ summary: 'All listings in any status' })
  @ApiPaginatedResponse(OpportunitySummaryDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(
    @Query() q: AdminListOpportunitiesQueryDto,
  ): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const sort = parseSort<Opportunity>(q.sort, ['createdAt', 'deadline', 'title'], {
      field: 'createdAt',
      direction: 'desc',
    });
    return this.opportunities.adminList(
      { status: q.status, companyId: q.companyId, title: q.title },
      q.page,
      q.limit,
      sort,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'One listing in any status' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  get(@Param('id', ParseUUIDPipe) id: string): Promise<OpportunityResponseDto> {
    return this.opportunities.adminGet(id);
  }

  @Post(':id/moderation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Take down or close a published listing, with a reason',
    description:
      'TAKE_DOWN: PUBLISHED -> REJECTED (hidden; the company can fix it and publish again). ' +
      'CLOSE: PUBLISHED -> CLOSED (final). Nothing is deleted. The company is notified; the audit log records it.',
  })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'NOT_FOUND', 'INVALID_STATUS_TRANSITION', ...AUTH_ERRORS)
  moderate(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModerateOpportunityDto,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.moderate(admin, id, dto.action, dto.reason);
  }
}
