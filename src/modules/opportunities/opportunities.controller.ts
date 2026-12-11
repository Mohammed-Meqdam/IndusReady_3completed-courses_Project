import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  Public,
} from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { parseSort } from '@common/utils/sort.util';
import {
  OpportunityResponseDto,
  OpportunitySummaryDto,
  SearchOpportunitiesQueryDto,
} from './dto/opportunity.dto';
import { Opportunity } from './entities/opportunity.entity';
import { OpportunitiesService } from './opportunities.service';

/** Public listing search and detail: guests and students see the same PUBLISHED listings. */
@ApiTags('opportunities')
@Public()
@Controller('opportunities')
export class OpportunitiesController {
  constructor(private readonly opportunities: OpportunitiesService) {}

  @Get()
  @ApiOperation({
    summary: 'Search published listings',
    description:
      'Listings past their deadline are hidden unless includeExpired=true. Filters combine with AND.',
  })
  @ApiPaginatedResponse(OpportunitySummaryDto)
  @ApiErrorResponses('VALIDATION_FAILED')
  search(@Query() q: SearchOpportunitiesQueryDto): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const sort = parseSort<Opportunity>(q.sort, ['publishedAt', 'deadline', 'title'], {
      field: 'publishedAt',
      direction: 'desc',
    });
    return this.opportunities.search(
      {
        q: q.q,
        type: q.type,
        focusDomainId: q.focusDomainId,
        skillId: q.skillId,
        location: q.location,
        isRemote: q.isRemote,
        companyId: q.companyId,
        deadlineAfter: q.deadlineAfter,
        deadlineBefore: q.deadlineBefore,
        openOnly: !q.includeExpired,
      },
      q.page,
      q.limit,
      sort,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'A published listing (isOpen tells whether applications are accepted)' })
  @ApiEnvelopeResponse(OpportunityResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<OpportunityResponseDto> {
    return this.opportunities.getPublic(id);
  }
}
