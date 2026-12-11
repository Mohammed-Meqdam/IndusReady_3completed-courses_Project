import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  CurrentUser,
  Roles,
} from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { CreateReportDto, ListMyReportsQueryDto, ReportResponseDto } from './dto/report.dto';
import { ReportsService } from './reports.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

/** Students and company users flag listings or users for an admin to look at. */
@ApiTags('reports')
@ApiBearerAuth()
@Roles(Role.STUDENT, Role.COMPANY)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @ApiOperation({
    summary: 'Report a published listing or a user',
    description:
      'The listing must be published and the user must exist (otherwise 404). You cannot report ' +
      'yourself. One pending report per target: a second one returns 409 CONFLICT. Admins are notified.',
  })
  @ApiEnvelopeResponse(ReportResponseDto, { status: 201 })
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'CONFLICT',
    'BUSINESS_RULE_VIOLATION',
    ...AUTH_ERRORS,
  )
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReportDto): Promise<ReportResponseDto> {
    return this.reports.create(user, dto);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Reports I sent, newest first, with the admin decision' })
  @ApiPaginatedResponse(ReportResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  listMine(
    @CurrentUser() user: AuthUser,
    @Query() q: ListMyReportsQueryDto,
  ): Promise<PaginatedResult<ReportResponseDto>> {
    return this.reports.listMine(user, q.page, q.limit);
  }
}
