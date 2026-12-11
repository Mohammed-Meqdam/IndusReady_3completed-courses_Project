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
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
  CurrentUser,
  Roles,
} from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { parseSort } from '@common/utils/sort.util';
import { attachmentDisposition } from '@common/utils/content-disposition.util';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { ApplicationsService } from './applications.service';
import {
  ChangeApplicationStatusDto,
  CompanyApplicationDetailDto,
  CompanyApplicationDto,
  ListCompanyApplicationsQueryDto,
} from './dto/application.dto';
import { Application } from './entities/application.entity';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

/** Applicants to my company's listings (OWNER and RECRUITER members, BR-05). */
@ApiTags('company: applications')
@ApiBearerAuth()
@Roles(Role.COMPANY)
@Controller('companies/me/applications')
export class CompanyApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  @ApiOperation({ summary: 'Applications to my listings (filter by listing and status)' })
  @ApiPaginatedResponse(CompanyApplicationDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'FORBIDDEN', 'NOT_FOUND', ...AUTH_ERRORS)
  list(
    @CurrentUser() user: AuthUser,
    @Query() q: ListCompanyApplicationsQueryDto,
  ): Promise<PaginatedResult<CompanyApplicationDto>> {
    const sort = parseSort<Application>(q.sort, ['createdAt', 'updatedAt'], {
      field: 'createdAt',
      direction: 'desc',
    });
    return this.applications.listForCompany(user, q.opportunityId, {
      status: q.status,
      page: q.page,
      limit: q.limit,
      sort,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'One application with its history and the statuses it can move to' })
  @ApiEnvelopeResponse(CompanyApplicationDetailDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', 'FORBIDDEN', ...AUTH_ERRORS)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompanyApplicationDetailDto> {
    return this.applications.getForCompany(user, id);
  }

  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Move an application to its next status',
    description:
      'Follows the transition map (no skipping steps; REJECTED and SELECTED are final). The student is notified.',
  })
  @ApiEnvelopeResponse(CompanyApplicationDetailDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'INVALID_STATUS_TRANSITION',
    'NOT_FOUND',
    'FORBIDDEN',
    ...AUTH_ERRORS,
  )
  changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeApplicationStatusDto,
  ): Promise<CompanyApplicationDetailDto> {
    return this.applications.changeStatusByCompany(user, id, dto.status, dto.note);
  }

  @Get(':id/cv')
  @ApiOperation({
    summary: 'Download the CV attached to this application (BR-07)',
    description:
      'Only while the application is active (not WITHDRAWN or REJECTED). Returns the raw file.',
  })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', 'FORBIDDEN', ...AUTH_ERRORS)
  async cv(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const file = await this.applications.openCv(user, id);
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      length: file.sizeBytes,
      disposition: attachmentDisposition(file.fileName),
    });
  }
}
