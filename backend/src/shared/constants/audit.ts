import { ValueOf } from './enum.util';

/** What an audit log entry is about. */
export const AuditTargetType = {
  USER: 'USER',
  COMPANY: 'COMPANY',
  OPPORTUNITY: 'OPPORTUNITY',
  REPORT: 'REPORT',
  CATEGORY: 'CATEGORY',
} as const;
export type AuditTargetType = ValueOf<typeof AuditTargetType>;
