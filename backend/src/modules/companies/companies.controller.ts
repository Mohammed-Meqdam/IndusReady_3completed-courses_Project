import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelopeResponse,
  ApiErrorResponses,
  CurrentUser,
  Public,
  Roles,
} from '@common/decorators';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { CompaniesService } from './companies.service';
import {
  MyCompanyResponseDto,
  PublicCompanyResponseDto,
  UpdateCompanyDto,
} from './dto/company.dto';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('companies')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Roles(Role.COMPANY)
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'My company (any member), including verification status and my role' })
  @ApiEnvelopeResponse(MyCompanyResponseDto)
  @ApiErrorResponses('NOT_FOUND', ...AUTH_ERRORS)
  getMine(@CurrentUser() user: AuthUser): Promise<MyCompanyResponseDto> {
    return this.companies.getMyCompany(user);
  }

  @Roles(Role.COMPANY)
  @Patch('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Edit my company profile (OWNER only; name locked once APPROVED)' })
  @ApiEnvelopeResponse(MyCompanyResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'FORBIDDEN',
    'BUSINESS_RULE_VIOLATION',
    'NOT_FOUND',
    ...AUTH_ERRORS,
  )
  updateMine(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateCompanyDto,
  ): Promise<MyCompanyResponseDto> {
    return this.companies.updateMyCompany(user, dto);
  }

  @Roles(Role.COMPANY)
  @Post('me/verification-request')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Ask for verification again after a rejection (OWNER only)',
    description:
      'New companies are already PENDING. Allowed only from REJECTED; otherwise 422 INVALID_STATUS_TRANSITION.',
  })
  @ApiEnvelopeResponse(MyCompanyResponseDto)
  @ApiErrorResponses('INVALID_STATUS_TRANSITION', 'FORBIDDEN', 'NOT_FOUND', ...AUTH_ERRORS)
  requestVerification(@CurrentUser() user: AuthUser): Promise<MyCompanyResponseDto> {
    return this.companies.requestVerification(user);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Public company page (APPROVED companies only; others 404)' })
  @ApiEnvelopeResponse(PublicCompanyResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED')
  getPublic(@Param('id', ParseUUIDPipe) id: string): Promise<PublicCompanyResponseDto> {
    return this.companies.getPublicCompany(id);
  }
}
