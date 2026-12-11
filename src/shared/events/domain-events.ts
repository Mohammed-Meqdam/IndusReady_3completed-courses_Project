import {
  ApplicationStatus,
  CategoryType,
  OpportunityStatus,
  ReportStatus,
  ReportTargetType,
  Role,
} from '../constants';

/**
 * Domain event catalogue. Modules EMIT these after a state change; side effects
 * (in-app notifications, audit log, email later) LISTEN to them. The emitting
 * module never knows who listens, so new features plug in without touching it,
 * and the transport can later move to a message queue.
 *
 * Naming: `<entity>.<past-tense-verb>`. Payloads carry IDs (not whole entities),
 * so they stay small and safe to put on a queue; listeners load what they need.
 */
export const DomainEvent = {
  USER_REGISTERED: 'user.registered',
  USER_SUSPENDED: 'user.suspended',
  USER_RESTORED: 'user.restored',

  COMPANY_VERIFICATION_REQUESTED: 'company.verification_requested',
  COMPANY_VERIFIED: 'company.verified',
  COMPANY_REJECTED: 'company.rejected',

  OPPORTUNITY_PUBLISHED: 'opportunity.published',
  OPPORTUNITY_CLOSED: 'opportunity.closed',
  OPPORTUNITY_MODERATED: 'opportunity.moderated',

  APPLICATION_SUBMITTED: 'application.submitted',
  APPLICATION_STATUS_CHANGED: 'application.status_changed',
  APPLICATION_WITHDRAWN: 'application.withdrawn',

  REPORT_CREATED: 'report.created',
  REPORT_STATUS_CHANGED: 'report.status_changed',
  REPORT_RESOLVED: 'report.resolved',

  CATEGORY_CREATED: 'category.created',
  CATEGORY_UPDATED: 'category.updated',
} as const;
export type DomainEventName = (typeof DomainEvent)[keyof typeof DomainEvent];

/** Fields every event carries. Filled in by the publisher if omitted. */
export interface EventMeta {
  /** ISO 8601 UTC */
  occurredAt: string;
  /** User who caused the event; null for system actions. Feeds the audit log (BR-06). */
  actorId: string | null;
}

/** Payload type for each event name. Adding an event = one line here + one in DomainEvent. */
export interface DomainEventPayloads {
  'user.registered': { userId: string; role: Role };
  'user.suspended': { userId: string; reason: string };
  'user.restored': { userId: string };

  'company.verification_requested': { companyId: string };
  // Listeners notify the company's members (look them up by companyId).
  'company.verified': { companyId: string };
  'company.rejected': { companyId: string; reason: string };

  'opportunity.published': { opportunityId: string; companyId: string };
  'opportunity.closed': { opportunityId: string; companyId: string };
  'opportunity.moderated': {
    opportunityId: string;
    companyId: string;
    newStatus: OpportunityStatus;
    reason: string;
  };

  'application.submitted': { applicationId: string; opportunityId: string; studentUserId: string };
  'application.status_changed': {
    applicationId: string;
    opportunityId: string;
    studentUserId: string;
    from: ApplicationStatus;
    to: ApplicationStatus;
  };
  'application.withdrawn': { applicationId: string; opportunityId: string; studentUserId: string };

  'report.created': { reportId: string; targetType: ReportTargetType; targetId: string };
  // Every admin move of a report (audited, BR-06).
  'report.status_changed': {
    reportId: string;
    from: ReportStatus;
    to: ReportStatus;
    note: string | null;
  };
  // Final decision (RESOLVED or REJECTED); the reporter is told.
  'report.resolved': {
    reportId: string;
    status: ReportStatus;
    reporterUserId: string;
    note: string;
  };

  'category.created': { categoryId: string; type: CategoryType; name: string };
  // Only the fields that were sent.
  'category.updated': { categoryId: string; name?: string; isActive?: boolean };
}

/** Compile-time check: every event name has a payload type and vice versa. */
type _Exhaustive = [DomainEventName] extends [keyof DomainEventPayloads]
  ? [keyof DomainEventPayloads] extends [DomainEventName]
    ? true
    : never
  : never;
export const DOMAIN_EVENTS_EXHAUSTIVE: _Exhaustive = true;

/** What a listener receives: the payload plus meta. */
export type DomainEventEnvelope<K extends DomainEventName> = DomainEventPayloads[K] & EventMeta;
