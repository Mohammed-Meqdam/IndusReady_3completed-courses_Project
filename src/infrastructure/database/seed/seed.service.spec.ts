import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '@config/configuration';
import type { User } from '@modules/users/entities/user.entity';
import { AccountStatus, Role } from '@shared/constants';
import { PasswordHasher } from '@infrastructure/security/password-hasher';
import { StorageService } from '@infrastructure/storage/storage.interface';
import { InMemoryDatabase, Tables } from '../in-memory/in-memory-database';
import { SEED_ACCOUNTS } from './seed-data';
import { SeedService } from './seed.service';

const fakeHasher: PasswordHasher = {
  hash: (plain) => Promise.resolve(`hashed:${plain}`),
  verify: () => Promise.resolve(true),
};

const fakeStorage = {
  save: (data: Buffer) => Promise.resolve({ key: 'documents/seed.pdf', size: data.length }),
} as unknown as StorageService;

function makeService(source: 'memory' | 'prisma', isProduction: boolean) {
  const db = new InMemoryDatabase();
  const values = { data: { source }, app: { isProduction } };
  const config = { get: (key: keyof typeof values) => values[key] } as unknown as ConfigService<
    AppConfig,
    true
  >;
  return { db, service: new SeedService(db, config, fakeHasher, fakeStorage) };
}

describe('SeedService', () => {
  it('seeds the demo data in development with DATA_SOURCE=memory', async () => {
    const { db, service } = makeService('memory', false);
    await service.onApplicationBootstrap();

    const users = db.table<User>(Tables.USERS).findMany();
    expect(users).toHaveLength(SEED_ACCOUNTS.length);
    expect(users.filter((u) => u.role === Role.ADMIN)).toHaveLength(1);
    expect(users.some((u) => u.status === AccountStatus.SUSPENDED)).toBe(true);
    expect(users.every((u) => u.passwordHash.startsWith('hashed:'))).toBe(true);
  });

  it('NEVER seeds in production (demo accounts share a known password)', async () => {
    const { db, service } = makeService('memory', true);
    await service.onApplicationBootstrap();
    expect(db.table(Tables.USERS).count()).toBe(0);
  });

  it('does not seed when a real database is used', async () => {
    const { db, service } = makeService('prisma', false);
    await service.onApplicationBootstrap();
    expect(db.table(Tables.USERS).count()).toBe(0);
  });

  it('only uses reserved .test email domains (synthetic data)', () => {
    expect(SEED_ACCOUNTS.every((a) => a.email.endsWith('.test'))).toBe(true);
  });
});
