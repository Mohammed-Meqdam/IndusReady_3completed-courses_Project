import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponses, ApiPaginatedResponse, Roles } from '@common/decorators';
import { PaginatedResult } from '@common/dto';
import { Role } from '@shared/constants';
import { AuditLogResponseDto, ListAuditLogsQueryDto } from './dto/audit-log.dto';
import { AuditService } from './audit.service';

@ApiTags('admin: audit')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Sensitive admin actions, newest first (BR-06)',
    description:
      'Company verification decisions, user suspension and restore, listing moderation and report decisions.',
  })
  @ApiPaginatedResponse(AuditLogResponseDto)
  @ApiErrorResponses(
    'VALIDATION_FAILED',
    'UNAUTHENTICATED',
    'TOKEN_INVALID',
    'ACCOUNT_SUSPENDED',
    'ROLE_NOT_ALLOWED',
  )
  list(@Query() q: ListAuditLogsQueryDto): Promise<PaginatedResult<AuditLogResponseDto>> {
    return this.audit.list(
      {
        actorUserId: q.actorUserId,
        action: q.action,
        targetType: q.targetType,
        targetId: q.targetId,
        from: q.from ? new Date(q.from) : undefined,
        to: q.to ? new Date(q.to) : undefined,
      },
      q.page,
      q.limit,
    );
  }
}
