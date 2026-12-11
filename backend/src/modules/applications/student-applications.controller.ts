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
import { ApplicationsService } from './applications.service';
import {
  ApplyDto,
  ListMyApplicationsQueryDto,
  MyApplicationDetailDto,
  MyApplicationDto,
} from './dto/application.dto';
import { Application } from './entities/application.entity';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('students')
@ApiBearerAuth()
@Roles(Role.STUDENT)
@Controller('students/me/applications')
export class StudentApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post()
  @ApiOperation({
    summary: 'Apply to a listing',
    description:
      'Only listings with isOpen=true (BR-03). One application per listing, also after withdrawing (BR-04: 409 APPLICATION_DUPLICATE). ' +
      'Applying shares your profile with the company, plus the CV you attach.',
  })
  @ApiEnvelopeResponse(MyApplicationDetailDto, { status: 201 })
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'OPPORTUNITY_NOT_OPEN',
    'APPLICATION_DUPLICATE',
    ...AUTH_ERRORS,
  )
  apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyDto): Promise<MyApplicationDetailDto> {
    return this.applications.apply(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'My applications' })
  @ApiPaginatedResponse(MyApplicationDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  list(
    @CurrentUser() user: AuthUser,
    @Query() q: ListMyApplicationsQueryDto,
  ): Promise<PaginatedResult<MyApplicationDto>> {
    const sort = parseSort<Application>(q.sort, ['createdAt', 'updatedAt'], {
      field: 'createdAt',
      direction: 'desc',
    });
    return this.applications.listMine(user, {
      status: q.status,
      page: q.page,
      limit: q.limit,
      sort,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my applications, with its status history' })
  @ApiEnvelopeResponse(MyApplicationDetailDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MyApplicationDetailDto> {
    return this.applications.getMine(user, id);
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw (final; you cannot apply to that listing again)' })
  @ApiEnvelopeResponse(MyApplicationDetailDto)
  @ApiErrorResponses('INVALID_STATUS_TRANSITION', 'NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MyApplicationDetailDto> {
    return this.applications.withdraw(user, id);
  }
}
