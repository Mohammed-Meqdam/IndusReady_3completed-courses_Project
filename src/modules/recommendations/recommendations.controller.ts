import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelopeResponse, ApiErrorResponses, CurrentUser, Roles } from '@common/decorators';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { RecommendationDto, RecommendationsQueryDto } from './dto/recommendation.dto';
import { RecommendationsService } from './recommendations.service';

@ApiTags('students')
@ApiBearerAuth()
@Roles(Role.STUDENT)
@Controller('students/me/recommendations')
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listings recommended for me, best first, each with the reasons',
    description:
      'Rule-based: +3 when the listing matches my focus domain, +2 per skill I have that it asks for. ' +
      'Only open listings I have not applied to. Empty until I set a focus domain or skills.',
  })
  @ApiEnvelopeResponse(RecommendationDto, { isArray: true })
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'UNAUTHENTICATED',
    'TOKEN_INVALID',
    'ACCOUNT_SUSPENDED',
    'ROLE_NOT_ALLOWED',
  )
  list(
    @CurrentUser() user: AuthUser,
    @Query() q: RecommendationsQueryDto,
  ): Promise<RecommendationDto[]> {
    return this.recommendations.forStudent(user, q.limit);
  }
}
