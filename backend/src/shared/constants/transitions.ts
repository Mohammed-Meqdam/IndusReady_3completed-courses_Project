import { Role } from './roles';
import {
  AccountStatus,
  ApplicationStatus,
  CompanyVerificationStatus,
  OpportunityStatus,
  ReportStatus,
} from './statuses';

/**
 * Status state machines: the ONLY place that decides which status changes are legal
 * and which role may make them. Services call `assertTransition` (see
 * transition.util.ts) before every status change, so a rule is changed here once,
 * never scattered through if-statements. Mirrored in docs/shared-values.md.
 *
 * Shape: { FROM: { TO: [roles allowed to make this change] } }.
 * A status with no entries is final.
 */
export type TransitionMap<S extends string> = Readonly<
  Record<S, Readonly<Partial<Record<S, readonly Role[]>>>>
>;

export const OPPORTUNITY_TRANSITIONS: TransitionMap<OpportunityStatus> = {
  DRAFT: {
    // Default flow: an APPROVED company (BR-02, checked in the service) publishes directly.
    PUBLISHED: [Role.COMPANY],
    // Kept for when the team turns on admin pre-approval of listings (open decision).
    PENDING: [Role.COMPANY],
  },
  PENDING: {
    PUBLISHED: [Role.ADMIN],
    REJECTED: [Role.ADMIN],
    DRAFT: [Role.COMPANY], // company withdraws it for editing
  },
  PUBLISHED: {
    CLOSED: [Role.COMPANY, Role.ADMIN], // ADMIN: "remove" moderation, final
    REJECTED: [Role.ADMIN], // ADMIN: "disable" moderation (taken down; the company can fix it)
  },
  REJECTED: {
    DRAFT: [Role.COMPANY], // fix and resubmit
  },
  CLOSED: {},
};

export const APPLICATION_TRANSITIONS: TransitionMap<ApplicationStatus> = {
  SUBMITTED: {
    UNDER_REVIEW: [Role.COMPANY],
    REJECTED: [Role.COMPANY],
    WITHDRAWN: [Role.STUDENT],
  },
  UNDER_REVIEW: {
    SHORTLISTED: [Role.COMPANY],
    REJECTED: [Role.COMPANY],
    WITHDRAWN: [Role.STUDENT],
  },
  SHORTLISTED: {
    SELECTED: [Role.COMPANY],
    REJECTED: [Role.COMPANY],
    WITHDRAWN: [Role.STUDENT],
  },
  REJECTED: {},
  SELECTED: {},
  WITHDRAWN: {},
};

export const COMPANY_VERIFICATION_TRANSITIONS: TransitionMap<CompanyVerificationStatus> = {
  PENDING: {
    APPROVED: [Role.ADMIN],
    REJECTED: [Role.ADMIN],
  },
  REJECTED: {
    PENDING: [Role.COMPANY], // resubmit after fixing the profile
  },
  APPROVED: {},
};

/**
 * Account status. Only admins change it (BR-08). PENDING_VERIFICATION is reserved for
 * email verification (not in the MVP), so nothing moves into or out of it yet.
 */
export const ACCOUNT_STATUS_TRANSITIONS: TransitionMap<AccountStatus> = {
  ACTIVE: { SUSPENDED: [Role.ADMIN] },
  SUSPENDED: { ACTIVE: [Role.ADMIN] },
  PENDING_VERIFICATION: {},
};

export const REPORT_TRANSITIONS: TransitionMap<ReportStatus> = {
  OPEN: {
    UNDER_REVIEW: [Role.ADMIN],
    RESOLVED: [Role.ADMIN],
    REJECTED: [Role.ADMIN],
  },
  UNDER_REVIEW: {
    RESOLVED: [Role.ADMIN],
    REJECTED: [Role.ADMIN],
  },
  RESOLVED: {},
  REJECTED: {},
};
