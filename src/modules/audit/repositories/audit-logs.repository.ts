import { AuditTargetType } from '@shared/constants';
import { DomainEventName } from '@shared/events';
import { CreateInput, PageRequest, PageResult } from '@shared/interfaces';
import { AuditLog } from '../entities/audit-log.entity';

export const AUDIT_LOGS_REPOSITORY = Symbol('AUDIT_LOGS_REPOSITORY');

export interface AuditLogFilter {
  actorUserId?: string;
  action?: DomainEventName;
  targetType?: AuditTargetType;
  targetId?: string;
  /** occurredAt >= from */
  from?: Date;
  /** occurredAt < to */
  to?: Date;
}

/** Deliberately no update or delete: the log is append-only. */
export interface AuditLogsRepository {
  create(input: CreateInput<AuditLog>): Promise<AuditLog>;
  /** Newest first (by occurredAt). */
  findPage(
    filter: AuditLogFilter,
    page: Omit<PageRequest<AuditLog>, 'sort'>,
  ): Promise<PageResult<AuditLog>>;
}
