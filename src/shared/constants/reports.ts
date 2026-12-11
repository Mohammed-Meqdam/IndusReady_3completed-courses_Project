import { ValueOf } from './enum.util';

/** What a report is about. */
export const ReportTargetType = {
  OPPORTUNITY: 'OPPORTUNITY',
  USER: 'USER',
} as const;
export type ReportTargetType = ValueOf<typeof ReportTargetType>;

export const MODERATION_LIMITS = {
  reasonMin: 10,
  reasonMax: 1000,
  /** Reason an admin gives for suspending, taking down or closing (shown to the person affected). */
  adminReasonMin: 5,
  adminReasonMax: 500,
} as const;
