import { NotificationEntityType, NotificationType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Notification extends BaseEntity {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType: NotificationEntityType | null;
  entityId: string | null;
  readAt: Date | null;
}
