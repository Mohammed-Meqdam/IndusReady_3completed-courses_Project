import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { NotificationEntityType, NotificationType } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import {
  MarkAllReadResultDto,
  NotificationResponseDto,
  UnreadCountDto,
} from './dto/notification.dto';
import {
  NOTIFICATIONS_REPOSITORY,
  type NotificationsRepository,
} from './repositories/notifications.repository';

export interface NotifyInput {
  type: NotificationType;
  title: string;
  body: string;
  entityType?: NotificationEntityType;
  entityId?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY) private readonly notifications: NotificationsRepository,
  ) {}

  /** Sends the same in-app notification to each recipient (later: email/push channels here too). */
  async notify(recipientUserIds: string[], input: NotifyInput): Promise<void> {
    const recipients = [...new Set(recipientUserIds)];
    if (!recipients.length) return;
    await this.notifications.createMany(
      recipients.map((recipientUserId) => ({
        recipientUserId,
        type: input.type,
        title: input.title,
        body: input.body,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        readAt: null,
      })),
    );
  }

  async list(user: AuthUser, unreadOnly: boolean, page: number, limit: number) {
    const result = await this.notifications.findPageByRecipient(user.id, unreadOnly, {
      page,
      limit,
    });
    return PaginatedResult.of(
      result.items.map((n) => NotificationResponseDto.from(n)),
      result.total,
      page,
      limit,
    );
  }

  async unreadCount(user: AuthUser): Promise<UnreadCountDto> {
    return { unread: await this.notifications.countUnread(user.id) };
  }

  /** Idempotent. Someone else's notification is reported as not found. */
  async markRead(user: AuthUser, id: string): Promise<void> {
    if (!(await this.notifications.markRead(user.id, id, new Date())))
      throw AppError.notFound('Notification');
  }

  async markAllRead(user: AuthUser): Promise<MarkAllReadResultDto> {
    return { updated: await this.notifications.markAllRead(user.id, new Date()) };
  }
}
