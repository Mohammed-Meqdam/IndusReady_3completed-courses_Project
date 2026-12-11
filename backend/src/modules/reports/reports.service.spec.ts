import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { UsersService } from '@modules/users/users.service';
import { AccountStatus, OpportunityStatus, ReportTargetType, Role } from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser } from '@shared/interfaces';
import { InMemoryReportsRepository } from './repositories/in-memory-reports.repository';
import { ReportsService } from './reports.service';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const STUDENT = user('student-1', Role.STUDENT);
const OTHER = user('student-2', Role.STUDENT);
const ADMIN = user('admin-1', Role.ADMIN);

const OPPS: Record<string, { title: string; status: OpportunityStatus }> = {
  live: { title: 'Backend Intern', status: OpportunityStatus.PUBLISHED },
  draft: { title: 'Hidden draft', status: OpportunityStatus.DRAFT },
};
/** The service only reads listings and users through these two lookups. */
const opportunitiesStub = {
  findById: (id: string) => Promise.resolve(OPPS[id] ? { id, ...OPPS[id] } : null),
} as unknown as OpportunitiesService;
const usersStub = {
  findById: (id: string) =>
    Promise.resolve(
      [STUDENT, OTHER].some((u) => u.id === id)
        ? { id, email: `${id}@x.test`, status: AccountStatus.ACTIVE }
        : null,
    ),
} as unknown as UsersService;

function setup() {
  const emitter = new EventEmitter2();
  const emitted: { name: string; payload: unknown }[] = [];
  emitter.onAny((name, payload) => emitted.push({ name: String(name), payload }));
  const service = new ReportsService(
    new InMemoryReportsRepository(new InMemoryDatabase()),
    opportunitiesStub,
    usersStub,
    new DomainEventsPublisher(emitter),
  );
  return { service, emitted };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

const listingReport = {
  targetType: ReportTargetType.OPPORTUNITY,
  targetId: 'live',
  reason: 'Asks applicants to pay a fee.',
};

describe('ReportsService', () => {
  it('creates an OPEN report about a published listing and emits report.created', async () => {
    const { service, emitted } = setup();
    const report = await service.create(STUDENT, listingReport);
    expect(report).toMatchObject({ status: 'OPEN', targetId: 'live', resolutionNote: null });
    expect(emitted).toEqual([
      {
        name: DomainEvent.REPORT_CREATED,
        payload: expect.objectContaining({ reportId: report.id, actorId: STUDENT.id }) as unknown,
      },
    ]);
  });

  it('only accepts targets the reporter can see, and never themselves', async () => {
    const { service } = setup();
    const at = (targetType: ReportTargetType, targetId: string) =>
      code(service.create(STUDENT, { ...listingReport, targetType, targetId }));
    expect(await at(ReportTargetType.OPPORTUNITY, 'draft')).toBe('NOT_FOUND');
    expect(await at(ReportTargetType.OPPORTUNITY, 'missing')).toBe('NOT_FOUND');
    expect(await at(ReportTargetType.USER, 'missing')).toBe('NOT_FOUND');
    expect(await at(ReportTargetType.USER, STUDENT.id)).toBe('BUSINESS_RULE_VIOLATION');
    expect(await at(ReportTargetType.USER, OTHER.id)).toBe('resolved');
  });

  it('refuses a second pending report on the same target, but allows one after a decision', async () => {
    const { service } = setup();
    const first = await service.create(STUDENT, listingReport);
    expect(await code(service.create(STUDENT, listingReport))).toBe('CONFLICT');
    expect(await code(service.create(OTHER, listingReport))).toBe('resolved'); // another reporter

    await service.changeStatus(ADMIN, first.id, 'REJECTED', 'Not a violation');
    expect(await code(service.create(STUDENT, listingReport))).toBe('resolved');
  });

  it('moves OPEN -> UNDER_REVIEW -> RESOLVED, tells the reporter and blocks further changes', async () => {
    const { service, emitted } = setup();
    const { id } = await service.create(STUDENT, listingReport);
    emitted.length = 0;

    const review = await service.changeStatus(ADMIN, id, 'UNDER_REVIEW', undefined);
    expect(review).toMatchObject({ status: 'UNDER_REVIEW', handledByUserId: ADMIN.id });
    // Audited, but not a decision yet: the reporter isn't told.
    expect(emitted.map((e) => e.name)).toEqual([DomainEvent.REPORT_STATUS_CHANGED]);
    expect(emitted[0].payload).toMatchObject({ from: 'OPEN', to: 'UNDER_REVIEW', note: null });
    emitted.length = 0;

    const done = await service.changeStatus(ADMIN, id, 'RESOLVED', 'Listing taken down');
    expect(done).toMatchObject({ status: 'RESOLVED', resolutionNote: 'Listing taken down' });
    expect(done.resolvedAt).not.toBeNull();
    expect(emitted.map((e) => e.name)).toEqual([
      DomainEvent.REPORT_STATUS_CHANGED,
      DomainEvent.REPORT_RESOLVED,
    ]);
    expect(emitted[1].payload).toMatchObject({
      reporterUserId: STUDENT.id,
      status: 'RESOLVED',
      note: 'Listing taken down',
      actorId: ADMIN.id,
    });

    expect(await code(service.changeStatus(ADMIN, id, 'REJECTED', 'Changed mind'))).toBe(
      'INVALID_STATUS_TRANSITION',
    );
  });

  it('needs a note for a final decision', async () => {
    const { service } = setup();
    const { id } = await service.create(STUDENT, listingReport);
    expect(await code(service.changeStatus(ADMIN, id, 'RESOLVED', undefined))).toBe(
      'VALIDATION_FAILED',
    );
    expect(await code(service.changeStatus(ADMIN, 'missing', 'RESOLVED', 'x'))).toBe('NOT_FOUND');
  });

  it('shows admins the target summary, filters the queue and counts pending reports', async () => {
    const { service } = setup();
    const a = await service.create(STUDENT, listingReport);
    await service.create(STUDENT, { ...listingReport, targetType: 'USER', targetId: OTHER.id });
    await service.changeStatus(ADMIN, a.id, 'REJECTED', 'Not a violation');

    expect((await service.adminGet(a.id)).target).toEqual({
      type: 'OPPORTUNITY',
      id: 'live',
      label: 'Backend Intern',
      status: 'PUBLISHED',
    });
    const open = await service.adminList({ status: 'OPEN' }, 1, 20, {
      field: 'createdAt',
      direction: 'asc',
    });
    expect(open.items.map((r) => r.target.label)).toEqual([`${OTHER.id}@x.test`]);
    expect(await service.countPending()).toBe(1);

    const mine = await service.listMine(STUDENT, 1, 20);
    expect(mine.meta.total).toBe(2);
    expect((await service.listMine(OTHER, 1, 20)).meta.total).toBe(0);
  });
});
