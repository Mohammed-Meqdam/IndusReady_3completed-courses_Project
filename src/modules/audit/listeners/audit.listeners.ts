import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditTargetType } from '@shared/constants';
import { DomainEvent, type DomainEventEnvelope, type DomainEventName } from '@shared/events';
import { AuditService } from '../audit.service';

/**
 * Writes the audit log (BR-06) from domain events, so admin features never call it
 * directly. Like the notification listeners, each handler catches its own errors:
 * the action has already been saved, and a logged failure is better than a 500 for it.
 */
@Injectable()
export class AuditListeners {
  private readonly logger = new Logger(AuditListeners.name);

  constructor(private readonly audit: AuditService) {}

  @OnEvent(DomainEvent.COMPANY_VERIFIED)
  async onCompanyVerified(e: DomainEventEnvelope<'company.verified'>): Promise<void> {
    await this.safely(DomainEvent.COMPANY_VERIFIED, e, AuditTargetType.COMPANY, e.companyId);
  }

  @OnEvent(DomainEvent.COMPANY_REJECTED)
  async onCompanyRejected(e: DomainEventEnvelope<'company.rejected'>): Promise<void> {
    await this.safely(DomainEvent.COMPANY_REJECTED, e, AuditTargetType.COMPANY, e.companyId, {
      reason: e.reason,
    });
  }

  @OnEvent(DomainEvent.USER_SUSPENDED)
  async onUserSuspended(e: DomainEventEnvelope<'user.suspended'>): Promise<void> {
    await this.safely(DomainEvent.USER_SUSPENDED, e, AuditTargetType.USER, e.userId, {
      reason: e.reason,
    });
  }

  @OnEvent(DomainEvent.USER_RESTORED)
  async onUserRestored(e: DomainEventEnvelope<'user.restored'>): Promise<void> {
    await this.safely(DomainEvent.USER_RESTORED, e, AuditTargetType.USER, e.userId);
  }

  @OnEvent(DomainEvent.OPPORTUNITY_MODERATED)
  async onOpportunityModerated(e: DomainEventEnvelope<'opportunity.moderated'>): Promise<void> {
    await this.safely(
      DomainEvent.OPPORTUNITY_MODERATED,
      e,
      AuditTargetType.OPPORTUNITY,
      e.opportunityId,
      { newStatus: e.newStatus, reason: e.reason, companyId: e.companyId },
    );
  }

  @OnEvent(DomainEvent.REPORT_RESOLVED)
  async onReportResolved(e: DomainEventEnvelope<'report.resolved'>): Promise<void> {
    await this.safely(DomainEvent.REPORT_RESOLVED, e, AuditTargetType.REPORT, e.reportId, {
      status: e.status,
      note: e.note,
    });
  }

  private async safely(
    action: DomainEventName,
    event: { actorId: string | null; occurredAt: string },
    targetType: AuditTargetType,
    targetId: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    try {
      await this.audit.record({
        actorUserId: event.actorId,
        action,
        targetType,
        targetId,
        metadata,
        occurredAt: event.occurredAt,
      });
    } catch (err) {
      this.logger.error({ err, action, targetId }, 'Could not write audit log');
    }
  }
}
