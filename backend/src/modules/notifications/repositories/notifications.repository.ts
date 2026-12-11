import { CreateInput, PageRequest, PageResult } from '@shared/interfaces';
import { Notification } from '../entities/notification.entity';

export const NOTIFICATIONS_REPOSITORY = Symbol('NOTIFICATIONS_REPOSITORY');

export interface NotificationsRepository {
  createMany(inputs: CreateInput<Notification>[]): Promise<Notification[]>;
  /** Newest first. */
  findPageByRecipient(
    recipientUserId: string,
    unreadOnly: boolean,
    page: Omit<PageRequest<Notification>, 'sort'>,
  ): Promise<PageResult<Notification>>;
  countUnread(recipientUserId: string): Promise<number>;
  /** Marks one of the recipient's notifications read; false if it isn't theirs or doesn't exist. */
  markRead(recipientUserId: string, id: string, at: Date): Promise<boolean>;
  markAllRead(recipientUserId: string, at: Date): Promise<number>;
}
