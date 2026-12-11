import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CompaniesService } from '@modules/companies/companies.service';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { UsersService } from '@modules/users/users.service';
import { NotificationEntityType, NotificationType } from '@shared/constants';
import { DomainEvent, type DomainEventEnvelope } from '@shared/events';
import { NotificationsService } from '../notifications.service';

const STATUS_TEXT: Record<string, string> = {
  UNDER_REVIEW: 'is being reviewed',
  SHORTLISTED: 'has been shortlisted',
  REJECTED: 'was not successful',
  SELECTED: 'was successful: you have been selected',
};

/**
 * Turns domain events into in-app notifications. Each handler catches its own
 * errors: a failed notification must never fail the action that caused it.
 */
@Injectable()
export class NotificationListeners {
  private readonly logger = new Logger(NotificationListeners.name);

  constructor(
    private readonly notifications: NotificationsService,
    private readonly companies: CompaniesService,
    private readonly opportunities: OpportunitiesService,
    private readonly users: UsersService,
  ) {}

  @OnEvent(DomainEvent.APPLICATION_SUBMITTED)
  async onApplicationSubmitted(e: DomainEventEnvelope<'application.submitted'>): Promise<void> {
    await this.safely(e, async () => {
      const opp = await this.opportunities.findById(e.opportunityId);
      if (!opp) return;
      await this.notifications.notify(await this.memberIds(opp.companyId), {
        type: NotificationType.APPLICATION_SUBMITTED,
        title: 'New application',
        body: `A student applied to "${opp.title}".`,
        entityType: NotificationEntityType.APPLICATION,
        entityId: e.applicationId,
      });
    });
  }

  @OnEvent(DomainEvent.APPLICATION_WITHDRAWN)
  async onApplicationWithdrawn(e: DomainEventEnvelope<'application.withdrawn'>): Promise<void> {
    await this.safely(e, async () => {
      const opp = await this.opportunities.findById(e.opportunityId);
      if (!opp) return;
      await this.notifications.notify(await this.memberIds(opp.companyId), {
        type: NotificationType.APPLICATION_WITHDRAWN,
        title: 'Application withdrawn',
        body: `A student withdrew their application to "${opp.title}".`,
        entityType: NotificationEntityType.APPLICATION,
        entityId: e.applicationId,
      });
    });
  }

  /** Phase 6 requirement: the student hears about every status change. */
  @OnEvent(DomainEvent.APPLICATION_STATUS_CHANGED)
  async onApplicationStatusChanged(
    e: DomainEventEnvelope<'application.status_changed'>,
  ): Promise<void> {
    await this.safely(e, async () => {
      const opp = await this.opportunities.findById(e.opportunityId);
      await this.notifications.notify([e.studentUserId], {
        type: NotificationType.APPLICATION_STATUS_CHANGED,
        title: 'Application update',
        body: `Your application for "${opp?.title ?? 'a listing'}" ${STATUS_TEXT[e.to] ?? `is now ${e.to}`}.`,
        entityType: NotificationEntityType.APPLICATION,
        entityId: e.applicationId,
      });
    });
  }

  @OnEvent(DomainEvent.COMPANY_VERIFIED)
  async onCompanyVerified(e: DomainEventEnvelope<'company.verified'>): Promise<void> {
    await this.safely(e, async () => {
      await this.notifications.notify(await this.memberIds(e.companyId), {
        type: NotificationType.COMPANY_VERIFIED,
        title: 'Company approved',
        body: 'Your company has been verified. You can now publish listings.',
        entityType: NotificationEntityType.COMPANY,
        entityId: e.companyId,
      });
    });
  }

  @OnEvent(DomainEvent.COMPANY_REJECTED)
  async onCompanyRejected(e: DomainEventEnvelope<'company.rejected'>): Promise<void> {
    await this.safely(e, async () => {
      await this.notifications.notify(await this.memberIds(e.companyId), {
        type: NotificationType.COMPANY_REJECTED,
        title: 'Company verification rejected',
        body: `Reason: ${e.reason}. Update your profile and request verification again.`,
        entityType: NotificationEntityType.COMPANY,
        entityId: e.companyId,
      });
    });
  }

  @OnEvent(DomainEvent.OPPORTUNITY_MODERATED)
  async onOpportunityModerated(e: DomainEventEnvelope<'opportunity.moderated'>): Promise<void> {
    await this.safely(e, async () => {
      const opp = await this.opportunities.findById(e.opportunityId);
      const what = e.newStatus === 'CLOSED' ? 'closed' : 'taken down';
      await this.notifications.notify(await this.memberIds(e.companyId), {
        type: NotificationType.OPPORTUNITY_MODERATED,
        title: 'Listing moderated',
        body: `An admin ${what} "${opp?.title ?? 'your listing'}". Reason: ${e.reason}`,
        entityType: NotificationEntityType.OPPORTUNITY,
        entityId: e.opportunityId,
      });
    });
  }

  @OnEvent(DomainEvent.REPORT_CREATED)
  async onReportCreated(e: DomainEventEnvelope<'report.created'>): Promise<void> {
    await this.safely(e, async () => {
      await this.notifications.notify(await this.users.listActiveAdminIds(), {
        type: NotificationType.REPORT_CREATED,
        title: 'New report',
        body: `A ${e.targetType === 'USER' ? 'user' : 'listing'} was reported and needs review.`,
        entityType: NotificationEntityType.REPORT,
        entityId: e.reportId,
      });
    });
  }

  @OnEvent(DomainEvent.REPORT_RESOLVED)
  async onReportResolved(e: DomainEventEnvelope<'report.resolved'>): Promise<void> {
    await this.safely(e, async () => {
      await this.notifications.notify([e.reporterUserId], {
        type: NotificationType.REPORT_RESOLVED,
        title: 'Your report was reviewed',
        body: `Decision: ${e.status === 'RESOLVED' ? 'action taken' : 'no action needed'}. ${e.note}`,
        entityType: NotificationEntityType.REPORT,
        entityId: e.reportId,
      });
    });
  }

  private async memberIds(companyId: string): Promise<string[]> {
    return (await this.companies.listMembers(companyId)).map((m) => m.userId);
  }

  private async safely(event: object, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (err) {
      this.logger.error({ err, event }, 'Could not create notification');
    }
  }
}
