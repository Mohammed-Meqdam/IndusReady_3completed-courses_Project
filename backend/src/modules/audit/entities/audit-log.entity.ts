import { AuditTargetType } from '@shared/constants';
import { DomainEventName } from '@shared/events';
import { BaseEntity } from '@shared/interfaces';

/** One sensitive admin action (BR-06). Append-only: never updated or deleted. */
export interface AuditLog extends BaseEntity {
  /** Who did it; null for system actions. */
  actorUserId: string | null;
  /** The domain event name, e.g. `user.suspended`. */
  action: DomainEventName;
  targetType: AuditTargetType;
  targetId: string;
  /** Small, non-secret details such as the reason or new status. */
  metadata: Record<string, string>;
  /** When the action happened (from the event), not when the row was written. */
  occurredAt: Date;
}
