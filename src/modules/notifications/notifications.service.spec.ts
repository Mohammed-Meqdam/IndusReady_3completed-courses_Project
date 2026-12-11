import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { AccountStatus, NotificationType, Role } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { NotificationsService } from './notifications.service';
import { InMemoryNotificationsRepository } from './repositories/in-memory-notifications.repository';

const user = (id: string): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role: Role.STUDENT,
  status: AccountStatus.ACTIVE,
});
const ME = user('me');
const YOU = user('you');
const note = (title: string) => ({
  type: NotificationType.APPLICATION_STATUS_CHANGED,
  title,
  body: `${title} body`,
});

describe('NotificationsService', () => {
  const setup = () =>
    new NotificationsService(new InMemoryNotificationsRepository(new InMemoryDatabase()));

  it('delivers once per recipient, newest first, and counts unread', async () => {
    const service = setup();
    await service.notify([ME.id, ME.id, YOU.id], note('First'));
    await service.notify([ME.id], note('Second'));
    const list = await service.list(ME, false, 1, 20);
    expect(list.items.map((n) => n.title)).toEqual(['Second', 'First']);
    expect((await service.unreadCount(ME)).unread).toBe(2);
    expect((await service.unreadCount(YOU)).unread).toBe(1);
  });

  it("marks read (idempotent) and refuses someone else's notification", async () => {
    const service = setup();
    await service.notify([ME.id], note('Hello'));
    const [n] = (await service.list(ME, false, 1, 20)).items;
    await expect(service.markRead(YOU, n.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await service.markRead(ME, n.id);
    await service.markRead(ME, n.id);
    expect((await service.list(ME, true, 1, 20)).items).toHaveLength(0);
    expect((await service.list(ME, false, 1, 20)).items[0].readAt).not.toBeNull();
  });

  it('marks all read', async () => {
    const service = setup();
    await service.notify([ME.id], note('A'));
    await service.notify([ME.id], note('B'));
    expect(await service.markAllRead(ME)).toEqual({ updated: 2 });
    expect((await service.unreadCount(ME)).unread).toBe(0);
  });
});
