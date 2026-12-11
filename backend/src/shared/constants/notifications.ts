import { ValueOf } from './enum.util';

export const NotificationType = {
  APPLICATION_SUBMITTED: 'APPLICATION_SUBMITTED',
  APPLICATION_STATUS_CHANGED: 'APPLICATION_STATUS_CHANGED',
  APPLICATION_WITHDRAWN: 'APPLICATION_WITHDRAWN',
  COMPANY_VERIFIED: 'COMPANY_VERIFIED',
  COMPANY_REJECTED: 'COMPANY_REJECTED',
  OPPORTUNITY_MODERATED: 'OPPORTUNITY_MODERATED',
  REPORT_CREATED: 'REPORT_CREATED',
  REPORT_RESOLVED: 'REPORT_RESOLVED',
} as const;
export type NotificationType = ValueOf<typeof NotificationType>;

/** What a notification points at, so the frontend can build the link. */
export const NotificationEntityType = {
  APPLICATION: 'APPLICATION',
  OPPORTUNITY: 'OPPORTUNITY',
  COMPANY: 'COMPANY',
  REPORT: 'REPORT',
} as const;
export type NotificationEntityType = ValueOf<typeof NotificationEntityType>;
