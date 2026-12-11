import { Readable } from 'node:stream';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { InMemoryCategoriesRepository } from '@modules/categories/repositories/in-memory-categories.repository';
import { CompaniesService } from '@modules/companies/companies.service';
import { InMemoryCompaniesRepository } from '@modules/companies/repositories/in-memory-companies.repository';
import { DocumentsService } from '@modules/documents/documents.service';
import { NotificationListeners } from '@modules/notifications/listeners/notification.listeners';
import { InMemoryUsersRepository } from '@modules/users/repositories/in-memory-users.repository';
import { UsersService } from '@modules/users/users.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { InMemoryNotificationsRepository } from '@modules/notifications/repositories/in-memory-notifications.repository';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { OpportunityPresenter } from '@modules/opportunities/opportunity.presenter';
import { InMemoryOpportunitiesRepository } from '@modules/opportunities/repositories/in-memory-opportunities.repository';
import { InMemorySavedOpportunitiesRepository } from '@modules/opportunities/repositories/in-memory-saved-opportunities.repository';
import { InMemoryOpportunitySearch } from '@modules/opportunities/search/in-memory-opportunity-search';
import { InMemoryAchievementsRepository } from '@modules/students/repositories/in-memory-achievements.repository';
import { InMemoryStudentProfilesRepository } from '@modules/students/repositories/in-memory-student-profiles.repository';
import { StudentAccessService } from '@modules/students/student-access.service';
import { StudentsService } from '@modules/students/students.service';
import { AccountStatus, ApplicationStatus, OpportunityType, Role } from '@shared/constants';
import {
  DomainEvent as DomainEventNames,
  type DomainEventEnvelope,
  type DomainEventName,
} from '@shared/events';
import { AuthUser } from '@shared/interfaces';
import { ApplicationsAccessChecker } from './application-access.checker';
import { ApplicationsService } from './applications.service';
import { ApplyDto } from './dto/application.dto';
import { InMemoryApplicationsRepository } from './repositories/in-memory-applications.repository';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const STUDENT = user('student-1', Role.STUDENT);
const OTHER_STUDENT = user('student-2', Role.STUDENT);
const OWNER = user('owner-1', Role.COMPANY);
const OTHER_COMPANY = user('owner-2', Role.COMPANY);
const ADMIN = user('admin-1', Role.ADMIN);
const DAY = 24 * 3600 * 1000;

/** Each student's own CV id in these tests. */
const cvOf = (who: AuthUser | string) => `cv-${typeof who === 'string' ? who : who.id}`;

/** Documents are tested in their own module; here only the two calls applications make. */
const documentsStub = {
  requireOwnCv: (studentUserId: string, id: string) =>
    id === cvOf(studentUserId)
      ? Promise.resolve()
      : Promise.reject(new AppError('VALIDATION_FAILED')),
  openApplicationCv: () =>
    Promise.resolve({
      stream: Readable.from('pdf'),
      mimeType: 'application/pdf',
      fileName: 'cv.pdf',
      sizeBytes: 3,
    }),
} as unknown as DocumentsService;

async function setup() {
  const db = new InMemoryDatabase();
  const emitter = new EventEmitter2();
  const events = new DomainEventsPublisher(emitter);
  const categories = new CategoriesService(
    new InMemoryCategoriesRepository(db),
    new DomainEventsPublisher(new EventEmitter2()),
  );
  const companies = new CompaniesService(new InMemoryCompaniesRepository(db), events, categories);
  const applicationsRepo = new InMemoryApplicationsRepository(db);
  const profiles = new InMemoryStudentProfilesRepository(db);
  const access = new StudentAccessService(
    profiles,
    companies,
    new ApplicationsAccessChecker(applicationsRepo),
  );
  const students = new StudentsService(
    profiles,
    new InMemoryAchievementsRepository(db),
    categories,
    access,
  );
  const oppRepo = new InMemoryOpportunitiesRepository(db);
  const opportunities = new OpportunitiesService(
    oppRepo,
    new InMemorySavedOpportunitiesRepository(db),
    new InMemoryOpportunitySearch(db),
    companies,
    categories,
    new OpportunityPresenter(companies, categories),
    events,
  );
  const service = new ApplicationsService(
    applicationsRepo,
    opportunities,
    companies,
    students,
    documentsStub,
    events,
  );

  // Notifications listen as in the app (@OnEvent does the same). emitAsync awaits the
  // promise a listener returns, so the notification exists when the action returns.
  const notifications = new NotificationsService(new InMemoryNotificationsRepository(db));
  const listeners = new NotificationListeners(
    notifications,
    companies,
    opportunities,
    new UsersService(new InMemoryUsersRepository(db)),
  );
  const listen = <K extends DomainEventName>(
    name: K,
    fn: (e: DomainEventEnvelope<K>) => Promise<void>,
  ) => emitter.on(name, fn as (e: DomainEventEnvelope<K>) => void);
  listen(DomainEventNames.APPLICATION_SUBMITTED, (e) => listeners.onApplicationSubmitted(e));
  listen(DomainEventNames.APPLICATION_STATUS_CHANGED, (e) =>
    listeners.onApplicationStatusChanged(e),
  );
  listen(DomainEventNames.APPLICATION_WITHDRAWN, (e) => listeners.onApplicationWithdrawn(e));

  for (const s of [STUDENT, OTHER_STUDENT])
    await students.createProfile({ userId: s.id, firstName: 'Sam', lastName: s.id });
  for (const [owner, name] of [
    [OWNER, 'Brightpath'],
    [OTHER_COMPANY, 'Northwind'],
  ] as const) {
    const c = await companies.registerCompany({ ownerUserId: owner.id, name });
    await companies.decideVerification(ADMIN, c.id, 'APPROVED', undefined);
  }
  const listing = async (who: AuthUser) => {
    const o = await opportunities.create(who, {
      title: 'Backend Developer Intern',
      description: 'Build REST APIs with NestJS and TypeScript.',
      type: OpportunityType.INTERNSHIP,
      location: 'Cairo',
      deadline: new Date(Date.now() + 30 * DAY),
    });
    await opportunities.publish(who, o.id);
    return o.id;
  };
  const oppId = await listing(OWNER);
  const otherOppId = await listing(OTHER_COMPANY);
  return { service, notifications, access, oppRepo, oppId, otherOppId, opportunities };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

describe('ApplicationsService', () => {
  it('applies to an open listing and notifies the company', async () => {
    const { service, notifications, oppId } = await setup();
    const app = await service.apply(STUDENT, {
      opportunityId: oppId,
      coverLetter: 'Hello!',
      cvDocumentId: cvOf(STUDENT),
    });
    expect(app).toMatchObject({
      status: 'SUBMITTED',
      canWithdraw: true,
      coverLetter: 'Hello!',
      cvDocumentId: cvOf(STUDENT),
    });
    expect(app.opportunity.title).toBe('Backend Developer Intern');
    expect(app.history).toEqual([
      expect.objectContaining({ fromStatus: null, toStatus: 'SUBMITTED' }),
    ]);
    expect((await notifications.unreadCount(OWNER)).unread).toBe(1);
  });

  it('BR-04: one application per listing, even after withdrawing', async () => {
    const { service, oppId } = await setup();
    const app = await service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) });
    expect(
      await code(service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) })),
    ).toBe('APPLICATION_DUPLICATE');
    await service.withdraw(STUDENT, app.id);
    expect(
      await code(service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) })),
    ).toBe('APPLICATION_DUPLICATE');
  });

  it('BR-03: refuses closed, expired and unpublished listings', async () => {
    const { service, oppRepo, oppId, opportunities } = await setup();
    await oppRepo.update(oppId, { deadline: new Date(Date.now() - 1000) });
    expect(
      await code(service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) })),
    ).toBe('OPPORTUNITY_NOT_OPEN');

    const draft = await opportunities.create(OWNER, {
      title: 'Draft listing',
      description: 'Not published yet, so nobody can apply.',
      type: OpportunityType.INTERNSHIP,
      location: 'Cairo',
      deadline: new Date(Date.now() + DAY),
    });
    expect(
      await code(service.apply(STUDENT, { opportunityId: draft.id, cvDocumentId: cvOf(STUDENT) })),
    ).toBe('OPPORTUNITY_NOT_OPEN');
    expect(
      await code(
        service.apply(STUDENT, {
          opportunityId: '00000000-0000-4000-8000-0000000000ff',
          cvDocumentId: cvOf(STUDENT),
        }),
      ),
    ).toBe('NOT_FOUND');
  });

  it('FR-25: a CV is required', async () => {
    const { service, oppId } = await setup();
    const err = await service
      .apply(STUDENT, { opportunityId: oppId } as ApplyDto)
      .catch((e: unknown) => e as AppError);
    expect(err).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect((err as AppError).details?.[0].field).toBe('cvDocumentId');
  });

  it("only attaches the student's own CV", async () => {
    const { service, oppId } = await setup();
    expect(
      await code(
        service.apply(OTHER_STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) }),
      ),
    ).toBe('VALIDATION_FAILED');
  });

  it('moves through the transition map, keeps history and notifies the student', async () => {
    const { service, notifications, oppId } = await setup();
    const { id } = await service.apply(STUDENT, {
      opportunityId: oppId,
      cvDocumentId: cvOf(STUDENT),
    });

    expect(
      await code(service.changeStatusByCompany(OWNER, id, ApplicationStatus.SELECTED, undefined)),
    ).toBe('INVALID_STATUS_TRANSITION'); // no skipping steps
    await service.changeStatusByCompany(OWNER, id, ApplicationStatus.UNDER_REVIEW, undefined);
    const res = await service.changeStatusByCompany(
      OWNER,
      id,
      ApplicationStatus.SHORTLISTED,
      'Interview on Monday',
    );
    expect(res.allowedNextStatuses.sort()).toEqual(['REJECTED', 'SELECTED']);
    expect(res.history.map((h) => h.toStatus)).toEqual([
      'SUBMITTED',
      'UNDER_REVIEW',
      'SHORTLISTED',
    ]);

    const mine = await service.getMine(STUDENT, id);
    expect(mine.history[2].note).toBe('Interview on Monday');
    const inbox = await notifications.list(STUDENT, false, 1, 20);
    expect(inbox.items.map((n) => n.body)).toEqual([
      'Your application for "Backend Developer Intern" has been shortlisted.',
      'Your application for "Backend Developer Intern" is being reviewed.',
    ]);

    await service.changeStatusByCompany(OWNER, id, ApplicationStatus.REJECTED, undefined);
    expect(await code(service.withdraw(STUDENT, id))).toBe('INVALID_STATUS_TRANSITION'); // final
    expect((await service.getMine(STUDENT, id)).canWithdraw).toBe(false);
  });

  it('BR-05: a company sees only applications to its own listings', async () => {
    const { service, oppId, otherOppId } = await setup();
    const mine = await service.apply(STUDENT, {
      opportunityId: oppId,
      cvDocumentId: cvOf(STUDENT),
    });
    await service.apply(STUDENT, { opportunityId: otherOppId, cvDocumentId: cvOf(STUDENT) });

    const list = await service.listForCompany(OWNER, undefined, {
      page: 1,
      limit: 20,
      sort: { field: 'createdAt', direction: 'desc' },
    });
    expect(list.items.map((a) => a.id)).toEqual([mine.id]);
    expect(list.items[0].student).toMatchObject({ userId: STUDENT.id, firstName: 'Sam' });
    expect(await code(service.getForCompany(OTHER_COMPANY, mine.id))).toBe('NOT_FOUND');
    expect(
      await code(
        service.changeStatusByCompany(
          OTHER_COMPANY,
          mine.id,
          ApplicationStatus.REJECTED,
          undefined,
        ),
      ),
    ).toBe('NOT_FOUND');
    expect(await code(service.getMine(OTHER_STUDENT, mine.id))).toBe('NOT_FOUND');
  });

  it('BR-07: an active application shares the profile and its CV; withdrawing ends that', async () => {
    const { service, access, oppId } = await setup();
    expect(await access.canViewProfile(OWNER, STUDENT.id)).toBe(false);

    const app = await service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) });
    expect(await access.canViewProfile(OWNER, STUDENT.id)).toBe(true);
    expect((await service.openCv(OWNER, app.id)).fileName).toBe('cv.pdf');

    await service.withdraw(STUDENT, app.id);
    expect(await access.canViewProfile(OWNER, STUDENT.id)).toBe(false);
    expect(await code(service.openCv(OWNER, app.id))).toBe('NOT_FOUND');
  });

  it('withdrawing notifies the company', async () => {
    const { service, notifications, oppId } = await setup();
    const app = await service.apply(STUDENT, { opportunityId: oppId, cvDocumentId: cvOf(STUDENT) });
    await service.withdraw(STUDENT, app.id);
    const inbox = await notifications.list(OWNER, true, 1, 20);
    expect(inbox.items.map((n) => n.type)).toEqual([
      'APPLICATION_WITHDRAWN',
      'APPLICATION_SUBMITTED',
    ]);
  });
});
