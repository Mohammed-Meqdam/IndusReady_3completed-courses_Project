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
  AdminListReportsQueryDto,
  AdminReportResponseDto,
  ChangeReportStatusDto,
} from './dto/report.dto';
import { Report } from './entities/report.entity';
import { ReportsService } from './reports.service';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('admin: reports')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @ApiOperation({ summary: 'Report queue, oldest first by default' })
  @ApiPaginatedResponse(AdminReportResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(@Query() q: AdminListReportsQueryDto): Promise<PaginatedResult<AdminReportResponseDto>> {
    const sort = parseSort<Report>(q.sort, ['createdAt'], { field: 'createdAt', direction: 'asc' });
    return this.reports.adminList(
      { status: q.status, targetType: q.targetType },
      q.page,
      q.limit,
      sort,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'One report, with a summary of its target' })
  @ApiEnvelopeResponse(AdminReportResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  get(@Param('id', ParseUUIDPipe) id: string): Promise<AdminReportResponseDto> {
    return this.reports.adminGet(id);
  }

  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Move a report: UNDER_REVIEW, then RESOLVED or REJECTED',
    description:
      'RESOLVED and REJECTED are final and need a note, which the reporter sees (they are notified). ' +
      'Acting on the target is separate: use the listing moderation or user suspension endpoints.',
  })
  @ApiEnvelopeResponse(AdminReportResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'NOT_FOUND', 'INVALID_STATUS_TRANSITION', ...AUTH_ERRORS)
  changeStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeReportStatusDto,
  ): Promise<AdminReportResponseDto> {
    return this.reports.changeStatus(admin, id, dto.status, dto.note);
  }
}
