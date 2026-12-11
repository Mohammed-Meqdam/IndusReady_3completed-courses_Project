import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, PageRequest, PageResult } from '@shared/interfaces';
import { Notification } from '../entities/notification.entity';
import { NotificationsRepository } from './notifications.repository';

@Injectable()
export class InMemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Notification>(Tables.NOTIFICATIONS);
  }

  createMany(inputs: CreateInput<Notification>[]): Promise<Notification[]> {
    return Promise.resolve(inputs.map((i) => this.table.insert(i)));
  }

  findPageByRecipient(
    recipientUserId: string,
    unreadOnly: boolean,
    { page, limit }: Omit<PageRequest<Notification>, 'sort'>,
  ): Promise<PageResult<Notification>> {
    // Newest first; same-millisecond rows keep reverse insertion order.
    const rows = this.table
      .findMany((n) => n.recipientUserId === recipientUserId && (!unreadOnly || n.readAt === null))
      .reverse()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (page - 1) * limit;
    return Promise.resolve({
      items: rows.slice(start, start + limit),
      total: rows.length,
      page,
      limit,
    });
  }

  countUnread(recipientUserId: string): Promise<number> {
    return Promise.resolve(
      this.table.count((n) => n.recipientUserId === recipientUserId && n.readAt === null),
    );
  }

  markRead(recipientUserId: string, id: string, at: Date): Promise<boolean> {
    const n = this.table.findById(id);
    if (n?.recipientUserId !== recipientUserId) return Promise.resolve(false);
    if (n.readAt === null) this.table.update(id, { readAt: at });
    return Promise.resolve(true);
  }

  markAllRead(recipientUserId: string, at: Date): Promise<number> {
    const unread = this.table.findMany(
      (n) => n.recipientUserId === recipientUserId && n.readAt === null,
    );
    unread.forEach((n) => this.table.update(n.id, { readAt: at }));
    return Promise.resolve(unread.length);
  }
}
