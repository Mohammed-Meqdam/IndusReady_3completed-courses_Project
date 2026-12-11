import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { AccountStatus, Role } from '@shared/constants';
import { InMemoryUsersRepository } from './repositories/in-memory-users.repository';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(() => {
    service = new UsersService(new InMemoryUsersRepository(new InMemoryDatabase()));
  });

  it('creates ACTIVE accounts with a normalised email', async () => {
    const user = await service.createAccount({
      email: '  Amina@Example.TEST ',
      passwordHash: 'h',
      role: Role.STUDENT,
    });
    expect(user).toMatchObject({ email: 'amina@example.test', status: AccountStatus.ACTIVE });
  });

  it('finds users by email case-insensitively', async () => {
    await service.createAccount({ email: 'a@x.test', passwordHash: 'h', role: Role.STUDENT });
    await expect(service.findByEmail('A@X.TEST')).resolves.not.toBeNull();
  });

  it('rejects a duplicate email with EMAIL_ALREADY_REGISTERED', async () => {
    await service.createAccount({ email: 'a@x.test', passwordHash: 'h', role: Role.STUDENT });
    await expect(
      service.createAccount({ email: 'A@x.test', passwordHash: 'h', role: Role.COMPANY }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED', status: 409 });
  });

  it('never creates an ADMIN account (BR-09)', async () => {
    await expect(
      service.createAccount({ email: 'boss@x.test', passwordHash: 'h', role: Role.ADMIN }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('changes account status', async () => {
    const user = await service.createAccount({
      email: 'a@x.test',
      passwordHash: 'h',
      role: Role.STUDENT,
    });
    await expect(service.setStatus(user.id, AccountStatus.SUSPENDED)).resolves.toMatchObject({
      status: AccountStatus.SUSPENDED,
    });
    await expect(service.setStatus('missing', AccountStatus.ACTIVE)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
