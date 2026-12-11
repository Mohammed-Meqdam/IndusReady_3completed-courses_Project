import { Logger } from '@nestjs/common';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEvent } from '@shared/events';
import { AuditService } from '../audit.service';
import { InMemoryAuditLogsRepository } from '../repositories/in-memory-audit-logs.repository';
import { AuditListeners } from './audit.listeners';

const meta = (actorId: string | null, occurredAt = new Date().toISOString()) => ({
  actorId,
  occurredAt,
});

function setup() {
  const audit = new AuditService(new InMemoryAuditLogsRepository(new InMemoryDatabase()));
  return { audit, listeners: new AuditListeners(audit) };
}

describe('AuditListeners', () => {
  it('records each sensitive admin action with actor, target and details', async () => {
    const { audit, listeners } = setup();
    await listeners.onUserSuspended({ userId: 'u-1', reason: 'Spam', ...meta('admin-1') });
    await listeners.onUserRestored({ userId: 'u-1', ...meta('admin-1') });
    await listeners.onCompanyVerified({ companyId: 'c-1', ...meta('admin-1') });
    await listeners.onCompanyRejected({ companyId: 'c-2', reason: 'No proof', ...meta('admin-2') });
    await listeners.onOpportunityModerated({
      opportunityId: 'o-1',
      companyId: 'c-1',
      newStatus: 'REJECTED',
      reason: 'Fee',
      ...meta('admin-1'),
    });
    await listeners.onCategoryCreated({
      categoryId: 'cat-1',
      type: 'SKILL',
      name: 'Rust',
      ...meta('admin-1'),
    });
    await listeners.onCategoryUpdated({ categoryId: 'cat-1', isActive: false, ...meta('admin-1') });
    await listeners.onReportStatusChanged({
      reportId: 'r-1',
      from: 'OPEN',
      to: 'UNDER_REVIEW',
      note: null,
      ...meta('admin-1'),
    });
    await listeners.onReportStatusChanged({
      reportId: 'r-1',
      from: 'UNDER_REVIEW',
      to: 'RESOLVED',
      note: 'Done',
      ...meta('admin-1'),
    });

    const all = await audit.list({}, 1, 20);
    expect(all.meta.total).toBe(9);
    // Newest first: the last action is on top.
    expect(all.items[0]).toMatchObject({
      action: DomainEvent.REPORT_STATUS_CHANGED,
      targetType: 'REPORT',
      targetId: 'r-1',
      actorUserId: 'admin-1',
      metadata: { from: 'UNDER_REVIEW', to: 'RESOLVED', note: 'Done' },
    });
    // A move without a note stores no note key.
    expect(all.items[1].metadata).toEqual({ from: 'OPEN', to: 'UNDER_REVIEW' });
    expect(all.items[2]).toMatchObject({
      action: DomainEvent.CATEGORY_UPDATED,
      targetType: 'CATEGORY',
      metadata: { isActive: 'false' },
    });
    expect(all.items[3].metadata).toEqual({ type: 'SKILL', name: 'Rust' });
    expect(all.items.find((l) => l.action === DomainEvent.USER_SUSPENDED)?.metadata).toEqual({
      reason: 'Spam',
    });

    const byActor = await audit.list({ actorUserId: 'admin-2' }, 1, 20);
    expect(byActor.items.map((l) => l.targetId)).toEqual(['c-2']);
    const users = await audit.list(
      { targetType: 'USER', action: DomainEvent.USER_RESTORED },
      1,
      20,
    );
    expect(users.meta.total).toBe(1);
  });

  it('filters by time, using when the action happened', async () => {
    const { audit, listeners } = setup();
    await listeners.onCompanyVerified({ companyId: 'old', ...meta('a', '2026-01-01T00:00:00Z') });
    await listeners.onCompanyVerified({ companyId: 'new', ...meta('a', '2026-06-01T00:00:00Z') });
    const recent = await audit.list({ from: new Date('2026-03-01T00:00:00Z') }, 1, 20);
    expect(recent.items.map((l) => l.targetId)).toEqual(['new']);
    const older = await audit.list({ to: new Date('2026-06-01T00:00:00Z') }, 1, 20);
    expect(older.items.map((l) => l.targetId)).toEqual(['old']);
  });

  it('logs and swallows a storage failure, so the admin action still succeeds', async () => {
    const failing = {
      record: () => Promise.reject(new Error('db down')),
    } as unknown as AuditService;
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await expect(
      new AuditListeners(failing).onUserRestored({ userId: 'u-1', ...meta('admin-1') }),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
