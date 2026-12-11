import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, PageRequest, PageResult } from '@shared/interfaces';
import { AuditLog } from '../entities/audit-log.entity';
import { AuditLogFilter, AuditLogsRepository } from './audit-logs.repository';

const matches = (l: AuditLog, f: AuditLogFilter) =>
  (!f.actorUserId || l.actorUserId === f.actorUserId) &&
  (!f.action || l.action === f.action) &&
  (!f.targetType || l.targetType === f.targetType) &&
  (!f.targetId || l.targetId === f.targetId) &&
  (!f.from || l.occurredAt >= f.from) &&
  (!f.to || l.occurredAt < f.to);

@Injectable()
export class InMemoryAuditLogsRepository implements AuditLogsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<AuditLog>(Tables.AUDIT_LOGS);
  }

  create(input: CreateInput<AuditLog>): Promise<AuditLog> {
    return Promise.resolve(this.table.insert(input));
  }

  findPage(
    filter: AuditLogFilter,
    { page, limit }: Omit<PageRequest<AuditLog>, 'sort'>,
  ): Promise<PageResult<AuditLog>> {
    // Newest first; same-millisecond rows keep reverse insertion order.
    const rows = this.table
      .findMany((l) => matches(l, filter))
      .reverse()
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    const start = (page - 1) * limit;
    return Promise.resolve({
      items: rows.slice(start, start + limit),
      total: rows.length,
      page,
      limit,
    });
  }
}
