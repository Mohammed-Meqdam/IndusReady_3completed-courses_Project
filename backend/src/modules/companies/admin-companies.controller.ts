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
import { CompaniesService } from './companies.service';
import {
  AdminCompanyResponseDto,
  AdminListCompaniesQueryDto,
  CompanyResponseDto,
  VerificationDecisionDto,
} from './dto/company.dto';
import { Company } from './entities/company.entity';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

/** Company verification by administrators. Lives here because it changes company data. */
@ApiTags('admin: companies')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/companies')
export class AdminCompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  @ApiOperation({
    summary: 'List companies, e.g. ?verificationStatus=PENDING for the verification queue',
  })
  @ApiPaginatedResponse(CompanyResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(@Query() q: AdminListCompaniesQueryDto): Promise<PaginatedResult<CompanyResponseDto>> {
    const sort = parseSort<Company>(q.sort, ['name', 'createdAt'], {
      field: 'createdAt',
      direction: 'asc',
    });
    return this.companies.adminList(
      { verificationStatus: q.verificationStatus, search: q.search },
      q.page,
      q.limit,
      sort,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Company details including members' })
  @ApiEnvelopeResponse(AdminCompanyResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  get(@Param('id', ParseUUIDPipe) id: string): Promise<AdminCompanyResponseDto> {
    return this.companies.adminGet(id);
  }

  @Post(':id/verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve or reject a PENDING company (reason required when rejecting)',
    description: 'Emits company.verified / company.rejected (notifications, audit log).',
  })
  @ApiEnvelopeResponse(AdminCompanyResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'NOT_FOUND', 'INVALID_STATUS_TRANSITION', ...AUTH_ERRORS)
  decide(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerificationDecisionDto,
  ): Promise<AdminCompanyResponseDto> {
    return this.companies.decideVerification(admin, id, dto.decision, dto.reason);
  }
}
