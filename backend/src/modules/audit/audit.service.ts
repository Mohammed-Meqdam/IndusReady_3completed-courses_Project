import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AuditTargetType } from '@shared/constants';
import { type DomainEventName } from '@shared/events';
import { AuditLogResponseDto } from './dto/audit-log.dto';
import {
  AUDIT_LOGS_REPOSITORY,
  AuditLogFilter,
  type AuditLogsRepository,
} from './repositories/audit-logs.repository';

export interface AuditEntryInput {
  actorUserId: string | null;
  action: DomainEventName;
  targetType: AuditTargetType;
  targetId: string;
  metadata?: Record<string, string>;
  occurredAt: string;
}

@Injectable()
export class AuditService {
  constructor(@Inject(AUDIT_LOGS_REPOSITORY) private readonly logs: AuditLogsRepository) {}

  async record(entry: AuditEntryInput): Promise<void> {
    await this.logs.create({
      actorUserId: entry.actorUserId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      metadata: entry.metadata ?? {},
      occurredAt: new Date(entry.occurredAt),
    });
  }

  async list(
    filter: AuditLogFilter,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<AuditLogResponseDto>> {
    const result = await this.logs.findPage(filter, { page, limit });
    return PaginatedResult.of(
      result.items.map((l) => AuditLogResponseDto.from(l)),
      result.total,
      page,
      limit,
    );
  }
}
