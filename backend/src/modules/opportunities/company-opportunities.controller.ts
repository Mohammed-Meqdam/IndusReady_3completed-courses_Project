import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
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
  CreateOpportunityDto,
  ListMyOpportunitiesQueryDto,
  OpportunityResponseDto,
  OpportunitySummaryDto,
  UpdateOpportunityDto,
} from './dto/opportunity.dto';
import { Opportunity } from './entities/opportunity.entity';
import { OpportunitiesService } from './opportunities.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

/** My company's listings, in every status. OWNER and RECRUITER members (BR-05). */
@ApiTags('company: opportunities')
@ApiBearerAuth()
@Roles(Role.COMPANY)
@Controller('companies/me/opportunities')
export class CompanyOpportunitiesController {
  constructor(private readonly opportunities: OpportunitiesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a listing (starts as DRAFT)',
    description:
      'Pending companies may prepare drafts; publishing needs an APPROVED company (BR-02).',
  })
  @ApiEnvelopeResponse(OpportunityResponseDto, { status: 201 })
  @ApiErrorResponses('VALIDATION_FAILED', 'FORBIDDEN', 'NOT_FOUND', ...AUTH_ERRORS)
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOpportunityDto,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: "My company's listings, any status" })
  @ApiPaginatedResponse(OpportunitySummaryDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'FORBIDDEN', 'NOT_FOUND', ...AUTH_ERRORS)
  list(
    @CurrentUser() user: AuthUser,
    @Query() q: ListMyOpportunitiesQueryDto,
  ): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const sort = parseSort<Opportunity>(q.sort, ['createdAt', 'deadline', 'title'], {
      field: 'createdAt',
      direction: 'desc',
    });
    return this.opportunities.listMine(user, q.status, q.page, q.limit, sort);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my listings' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', 'FORBIDDEN', ...AUTH_ERRORS)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.getMine(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a DRAFT, REJECTED or PUBLISHED listing' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'BUSINESS_RULE_VIOLATION',
    'NOT_FOUND',
    'FORBIDDEN',
    ...AUTH_ERRORS,
  )
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOpportunityDto,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.updateMine(user, id, dto);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft (company must be APPROVED; deadline in the future)' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses(
    'COMPANY_NOT_APPROVED',
    'INVALID_STATUS_TRANSITION',
    'BUSINESS_RULE_VIOLATION',
    'NOT_FOUND',
    'FORBIDDEN',
    ...AUTH_ERRORS,
  )
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.publish(user, id);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close a published listing (final; it stops accepting applications)' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('INVALID_STATUS_TRANSITION', 'NOT_FOUND', 'FORBIDDEN', ...AUTH_ERRORS)
  close(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.close(user, id);
  }

  @Post(':id/draft')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Move a REJECTED listing back to DRAFT (e.g. after an admin took it down), to fix and publish again',
  })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('INVALID_STATUS_TRANSITION', 'NOT_FOUND', 'FORBIDDEN', ...AUTH_ERRORS)
  revertToDraft(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OpportunityResponseDto> {
    return this.opportunities.revertToDraft(user, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a draft (published listings are closed instead)' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiErrorResponses('BUSINESS_RULE_VIOLATION', 'NOT_FOUND', 'FORBIDDEN', ...AUTH_ERRORS)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.opportunities.deleteMine(user, id);
  }
}
