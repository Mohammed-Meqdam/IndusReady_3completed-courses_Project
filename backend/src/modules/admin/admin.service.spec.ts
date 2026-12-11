import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { ApplicationsService } from '@modules/applications/applications.service';
import { CompaniesService } from '@modules/companies/companies.service';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { ReportsService } from '@modules/reports/reports.service';
import { InMemoryUsersRepository } from '@modules/users/repositories/in-memory-users.repository';
import { UsersService } from '@modules/users/users.service';
import { AccountStatus, CompanyVerificationStatus, Role } from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AdminService } from './admin.service';

/** Dashboard counts come from other modules' services; each is tested where it lives. */
const companiesStub = {
  count: (status?: string) => Promise.resolve(status === CompanyVerificationStatus.PENDING ? 2 : 5),
} as unknown as CompaniesService;
const opportunitiesStub = {
  countOpen: () => Promise.resolve(7),
} as unknown as OpportunitiesService;
const applicationsStub = {
  countByStatus: () =>
    Promise.resolve({
      SUBMITTED: 3,
      UNDER_REVIEW: 1,
      SHORTLISTED: 0,
      REJECTED: 2,
      SELECTED: 1,
      WITHDRAWN: 1,
    }),
} as unknown as ApplicationsService;
const reportsStub = { countPending: () => Promise.resolve(4) } as unknown as ReportsService;

async function setup() {
  const emitter = new EventEmitter2();
  const emitted: { name: string; payload: unknown }[] = [];
  emitter.onAny((name, payload) => emitted.push({ name: String(name), payload }));
  const usersRepo = new InMemoryUsersRepository(new InMemoryDatabase());
  const users = new UsersService(usersRepo);
  const service = new AdminService(
    users,
    companiesStub,
    opportunitiesStub,
    applicationsStub,
    reportsStub,
    new DomainEventsPublisher(emitter),
  );
  const make = (email: string, role: Role) =>
    users.createAccount({ email, passwordHash: 'hash', role });
  const student = await make('amina@x.test', Role.STUDENT);
  await make('omar@x.test', Role.STUDENT);
  const company = await make('hr@brightpath.test', Role.COMPANY);
  // Admins can't be created through createAccount (BR-09); this test needs one anyway.
  const adminUser = await usersRepo.create({
    email: 'root@x.test',
    passwordHash: 'hash',
    role: Role.ADMIN,
    status: AccountStatus.ACTIVE,
    lastLoginAt: null,
  });
  const admin = {
    id: adminUser.id,
    email: adminUser.email,
    role: Role.ADMIN,
    status: AccountStatus.ACTIVE,
  };
  return { service, users, emitted, student, company, admin };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

describe('AdminService', () => {
  it('builds the dashboard from every module', async () => {
    const { service } = await setup();
    expect(await service.dashboard()).toEqual({
      students: 2,
      companies: { total: 5, pendingVerification: 2 },
      openOpportunities: 7,
      applications: {
        total: 8,
        byStatus: {
          SUBMITTED: 3,
          UNDER_REVIEW: 1,
          SHORTLISTED: 0,
          REJECTED: 2,
          SELECTED: 1,
          WITHDRAWN: 1,
        },
      },
      pendingReports: 4,
    });
  });

  it('searches users by email part, role and status, without password hashes', async () => {
    const { service } = await setup();
    const sort = { field: 'email', direction: 'asc' } as const;
    const students = await service.listUsers({ role: Role.STUDENT }, 1, 20, sort);
    expect(students.items.map((u) => u.email)).toEqual(['amina@x.test', 'omar@x.test']);
    expect(students.items[0]).not.toHaveProperty('passwordHash');
    const byEmail = await service.listUsers({ email: 'BRIGHT' }, 1, 20, sort);
    expect(byEmail.items.map((u) => u.role)).toEqual([Role.COMPANY]);
  });

  it('suspends and restores an account, emitting audited events', async () => {
    const { service, users, emitted, student, admin } = await setup();
    const suspended = await service.suspend(admin, student.id, 'Spam listings');
    expect(suspended.status).toBe(AccountStatus.SUSPENDED);
    expect((await users.getById(student.id)).status).toBe(AccountStatus.SUSPENDED);
    expect(emitted[0]).toEqual({
      name: DomainEvent.USER_SUSPENDED,
      payload: expect.objectContaining({
        userId: student.id,
        reason: 'Spam listings',
        actorId: admin.id,
      }) as unknown,
    });

    expect(await code(service.suspend(admin, student.id, 'Again'))).toBe(
      'INVALID_STATUS_TRANSITION',
    );
    expect((await service.restore(admin, student.id)).status).toBe(AccountStatus.ACTIVE);
    expect(emitted.map((e) => e.name)).toEqual([
      DomainEvent.USER_SUSPENDED,
      DomainEvent.USER_RESTORED,
    ]);
    expect(await code(service.restore(admin, student.id))).toBe('INVALID_STATUS_TRANSITION');
  });

  it('never suspends an admin, and 404s for unknown users', async () => {
    const { service, admin } = await setup();
    expect(await code(service.suspend(admin, admin.id, 'reason'))).toBe('BUSINESS_RULE_VIOLATION');
    expect(await code(service.suspend(admin, 'missing', 'reason'))).toBe('NOT_FOUND');
    expect(await code(service.getUser('missing'))).toBe('NOT_FOUND');
  });
});
