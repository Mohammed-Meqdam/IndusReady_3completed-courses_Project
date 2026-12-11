import { ReportStatus, ReportTargetType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/** A user's complaint about a listing or another user, handled by an admin. */
export interface Report extends BaseEntity {
  reporterUserId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  /** Admin who last moved the report (UNDER_REVIEW or a final decision). */
  handledByUserId: string | null;
  /** Shown to the reporter; required for a final decision. */
  resolutionNote: string | null;
  resolvedAt: Date | null;
}
