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
import { UserResponseDto } from '@modules/users/dto/user-response.dto';
import { User } from '@modules/users/entities/user.entity';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { AdminService } from './admin.service';
import { DashboardDto, ListUsersQueryDto, SuspendUserDto } from './dto/admin.dto';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;

@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Platform counts for the admin home page' })
  @ApiEnvelopeResponse(DashboardDto)
  @ApiErrorResponses(...AUTH_ERRORS)
  dashboard(): Promise<DashboardDto> {
    return this.admin.dashboard();
  }

  @Get('users')
  @ApiOperation({ summary: 'Search accounts by email, role and status' })
  @ApiPaginatedResponse(UserResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', ...AUTH_ERRORS)
  listUsers(@Query() q: ListUsersQueryDto): Promise<PaginatedResult<UserResponseDto>> {
    const sort = parseSort<User>(q.sort, ['createdAt', 'email', 'lastLoginAt'], {
      field: 'createdAt',
      direction: 'desc',
    });
    return this.admin.listUsers(
      { email: q.email?.trim() || undefined, role: q.role, status: q.status },
      q.page,
      q.limit,
      sort,
    );
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'One account' })
  @ApiEnvelopeResponse(UserResponseDto)
  @ApiErrorResponses('NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  getUser(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.admin.getUser(id);
  }

  @Post('users/:id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Suspend an account (BR-08)',
    description:
      'The user is blocked on their next request and signed out everywhere. Admin accounts cannot be ' +
      'suspended (422). Only ACTIVE accounts can be suspended. Audited.',
  })
  @ApiEnvelopeResponse(UserResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'BUSINESS_RULE_VIOLATION',
    'INVALID_STATUS_TRANSITION',
    ...AUTH_ERRORS,
  )
  suspend(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SuspendUserDto,
  ): Promise<UserResponseDto> {
    return this.admin.suspend(admin, id, dto.reason);
  }

  @Post('users/:id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a suspended account. Audited.' })
  @ApiEnvelopeResponse(UserResponseDto)
  @ApiErrorResponses('VALIDATION_FAILED', 'NOT_FOUND', 'INVALID_STATUS_TRANSITION', ...AUTH_ERRORS)
  restore(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponseDto> {
    return this.admin.restore(admin, id);
  }
}
