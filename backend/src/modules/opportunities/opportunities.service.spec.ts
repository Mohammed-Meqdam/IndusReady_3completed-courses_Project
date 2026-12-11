import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { InMemoryCategoriesRepository } from '@modules/categories/repositories/in-memory-categories.repository';
import { CompaniesService } from '@modules/companies/companies.service';
import { InMemoryCompaniesRepository } from '@modules/companies/repositories/in-memory-companies.repository';
import {
  AccountStatus,
  CategoryType,
  CompanyMemberRole,
  OpportunityStatus,
  OpportunityType,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser } from '@shared/interfaces';
import { CreateOpportunityDto } from './dto/opportunity.dto';
import { OpportunitiesService } from './opportunities.service';
import { OpportunityPresenter } from './opportunity.presenter';
import { InMemoryOpportunitiesRepository } from './repositories/in-memory-opportunities.repository';
import { InMemorySavedOpportunitiesRepository } from './repositories/in-memory-saved-opportunities.repository';
import { InMemoryOpportunitySearch } from './search/in-memory-opportunity-search';
import { SavedOpportunitiesService } from './saved-opportunities.service';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const OWNER = user('owner-1', Role.COMPANY);
const RECRUITER = user('recruiter-1', Role.COMPANY);
const OTHER_COMPANY = user('owner-2', Role.COMPANY);
const PENDING_OWNER = user('owner-3', Role.COMPANY);
const STUDENT = user('student-1', Role.STUDENT);
const ADMIN = user('admin-1', Role.ADMIN);

const DAY = 24 * 3600 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

async function setup() {
  const db = new InMemoryDatabase();
  const emitter = new EventEmitter2();
  const emitted: string[] = [];
  emitter.onAny((e) => emitted.push(String(e)));
  const events = new DomainEventsPublisher(emitter);
  const categories = new CategoriesService(
    new InMemoryCategoriesRepository(db),
    new DomainEventsPublisher(new EventEmitter2()),
  );
  const companiesRepo = new InMemoryCompaniesRepository(db);
  const companies = new CompaniesService(companiesRepo, events, categories);

  const software = await categories.create(CategoryType.FOCUS_DOMAIN, 'Software Engineering');
  const node = await categories.create(CategoryType.SKILL, 'Node.js');
  const sql = await categories.create(CategoryType.SKILL, 'SQL');

  const approved = await companies.registerCompany({ ownerUserId: OWNER.id, name: 'Brightpath' });
  await companiesRepo.addMember({
    companyId: approved.id,
    userId: RECRUITER.id,
    role: CompanyMemberRole.RECRUITER,
  });
  await companies.decideVerification(ADMIN, approved.id, 'APPROVED', undefined);
  const other = await companies.registerCompany({
    ownerUserId: OTHER_COMPANY.id,
    name: 'Northwind',
  });
  await companies.decideVerification(ADMIN, other.id, 'APPROVED', undefined);
  await companies.registerCompany({ ownerUserId: PENDING_OWNER.id, name: 'Orbit' }); // stays PENDING

  const repo = new InMemoryOpportunitiesRepository(db);
  const saved = new InMemorySavedOpportunitiesRepository(db);
  const presenter = new OpportunityPresenter(companies, categories);
  const service = new OpportunitiesService(
    repo,
    saved,
    new InMemoryOpportunitySearch(db),
    companies,
    categories,
    presenter,
    events,
  );
  const savedService = new SavedOpportunitiesService(saved, repo, presenter);
  emitted.length = 0;
  return {
    service,
    savedService,
    repo,
    emitted,
    ids: { software: software.id, node: node.id, sql: sql.id },
  };
}

const draft = (over: Partial<CreateOpportunityDto> = {}): CreateOpportunityDto => ({
  title: 'Backend Developer Intern',
  description: 'Build REST APIs with NestJS and TypeScript.',
  type: OpportunityType.INTERNSHIP,
  location: 'Cairo',
  deadline: inDays(30),
  ...over,
});

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

describe('OpportunitiesService', () => {
  it('creates a DRAFT with categories resolved for display', async () => {
    const { service, ids } = await setup();
    const opp = await service.create(
      RECRUITER,
      draft({ focusDomainId: ids.software, skillIds: [ids.node, ids.node] }),
    );
    expect(opp).toMatchObject({ status: 'DRAFT', isOpen: false, company: { name: 'Brightpath' } });
    expect(opp.focusDomain?.name).toBe('Software Engineering');
    expect(opp.skills.map((s) => s.name)).toEqual(['Node.js']); // duplicates removed
  });

  it.each([
    ['a past deadline', draft({ deadline: inDays(-1) }), 'deadline'],
    ['no location for an on-site listing', draft({ location: null }), 'location'],
    [
      'a skill id that is not a SKILL',
      draft({ skillIds: ['00000000-0000-4000-8000-0000000000ff'] }),
      'skillIds',
    ],
  ])('rejects %s', async (_label, dto, field) => {
    const { service } = await setup();
    const err = await service.create(OWNER, dto).catch((e: unknown) => e as AppError);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).details?.[0].field).toBe(field);
  });

  it('allows remote listings without a location', async () => {
    const { service } = await setup();
    const opp = await service.create(OWNER, draft({ location: null, isRemote: true }));
    expect(opp).toMatchObject({ isRemote: true, location: null });
  });

  it('publishes only for APPROVED companies (BR-02) and emits opportunity.published', async () => {
    const { service, emitted } = await setup();
    const pending = await service.create(PENDING_OWNER, draft());
    expect(await code(service.publish(PENDING_OWNER, pending.id))).toBe('COMPANY_NOT_APPROVED');

    const opp = await service.create(OWNER, draft());
    const published = await service.publish(OWNER, opp.id);
    expect(published).toMatchObject({ status: 'PUBLISHED', isOpen: true });
    expect(published.publishedAt).not.toBeNull();
    expect(emitted).toContain(DomainEvent.OPPORTUNITY_PUBLISHED);
    expect(await code(service.publish(OWNER, opp.id))).toBe('INVALID_STATUS_TRANSITION');
  });

  it('refuses to publish a draft whose deadline has passed', async () => {
    const { service, repo } = await setup();
    const opp = await service.create(OWNER, draft());
    await repo.update(opp.id, { deadline: inDays(-1) }); // time moved on
    expect(await code(service.publish(OWNER, opp.id))).toBe('BUSINESS_RULE_VIOLATION');
  });

  it("hides other companies' listings (BR-05)", async () => {
    const { service } = await setup();
    const opp = await service.create(OWNER, draft());
    expect(await code(service.getMine(OTHER_COMPANY, opp.id))).toBe('NOT_FOUND');
    expect(await code(service.updateMine(OTHER_COMPANY, opp.id, { title: 'Hijacked title' }))).toBe(
      'NOT_FOUND',
    );
    expect(await code(service.deleteMine(OTHER_COMPANY, opp.id))).toBe('NOT_FOUND');
    // a recruiter of the same company may manage it
    expect(await code(service.getMine(RECRUITER, opp.id))).toBe('resolved');
  });

  it('closes a published listing (final), and only drafts can be deleted', async () => {
    const { service, emitted } = await setup();
    const opp = await service.create(OWNER, draft());
    await service.publish(OWNER, opp.id);
    expect(await code(service.deleteMine(OWNER, opp.id))).toBe('BUSINESS_RULE_VIOLATION');

    const closed = await service.close(OWNER, opp.id);
    expect(closed).toMatchObject({ status: 'CLOSED', isOpen: false });
    expect(emitted).toContain(DomainEvent.OPPORTUNITY_CLOSED);
    expect(await code(service.updateMine(OWNER, opp.id, { title: 'Reopened?' }))).toBe(
      'BUSINESS_RULE_VIOLATION',
    );

    const other = await service.create(OWNER, draft());
    await service.deleteMine(OWNER, other.id);
    expect(await code(service.getMine(OWNER, other.id))).toBe('NOT_FOUND');
  });

  it('edits a published listing but keeps the location rule', async () => {
    const { service } = await setup();
    const opp = await service.create(OWNER, draft());
    await service.publish(OWNER, opp.id);
    const updated = await service.updateMine(OWNER, opp.id, {
      deadline: inDays(90),
      title: 'Backend Intern (Node)',
    });
    expect(updated.title).toBe('Backend Intern (Node)');
    expect(await code(service.updateMine(OWNER, opp.id, { location: null }))).toBe(
      'VALIDATION_FAILED',
    );
    expect(
      (await service.updateMine(OWNER, opp.id, { location: null, isRemote: true })).location,
    ).toBeNull();
  });

  describe('moderation (admin)', () => {
    it('takes a published listing down to REJECTED; the company can revert it to DRAFT', async () => {
      const { service, emitted } = await setup();
      const opp = await service.create(OWNER, draft());
      await service.publish(OWNER, opp.id);
      emitted.length = 0;

      const down = await service.moderate(ADMIN, opp.id, 'TAKE_DOWN', 'Asks for a fee');
      expect(down.status).toBe(OpportunityStatus.REJECTED);
      expect(emitted).toEqual([DomainEvent.OPPORTUNITY_MODERATED]);
      expect(await code(service.getPublic(opp.id))).toBe('NOT_FOUND');

      expect((await service.revertToDraft(OWNER, opp.id)).status).toBe(OpportunityStatus.DRAFT);
      expect(await code(service.revertToDraft(OWNER, opp.id))).toBe('INVALID_STATUS_TRANSITION');
    });

    it('closes a published listing with closedAt set, and refuses drafts', async () => {
      const { service } = await setup();
      const opp = await service.create(OWNER, draft());
      expect(await code(service.moderate(ADMIN, opp.id, 'CLOSE', 'Spam'))).toBe(
        'INVALID_STATUS_TRANSITION',
      );
      await service.publish(OWNER, opp.id);
      const closed = await service.moderate(ADMIN, opp.id, 'CLOSE', 'Duplicate listing');
      expect(closed.status).toBe(OpportunityStatus.CLOSED);
      expect(closed.closedAt).not.toBeNull();
      expect(await code(service.moderate(ADMIN, 'missing', 'CLOSE', 'Spam'))).toBe('NOT_FOUND');
    });

    it('lists listings in any status for admins and counts open ones', async () => {
      const { service } = await setup();
      const a = await service.create(OWNER, draft({ title: 'Alpha' }));
      await service.create(OTHER_COMPANY, draft({ title: 'Beta' }));
      await service.publish(OWNER, a.id);
      const all = await service.adminList({}, 1, 20, { field: 'title', direction: 'asc' });
      expect(all.items.map((o) => o.title)).toEqual(['Alpha', 'Beta']);
      const drafts = await service.adminList({ status: OpportunityStatus.DRAFT }, 1, 20, {
        field: 'createdAt',
        direction: 'desc',
      });
      expect(drafts.items.map((o) => o.title)).toEqual(['Beta']);
      expect(await service.countOpen()).toBe(1);
      expect((await service.adminGet(a.id)).id).toBe(a.id);
    });
  });

  describe('search', () => {
    async function withListings() {
      const ctx = await setup();
      const { service, ids, repo } = ctx;
      const make = async (who: AuthUser, dto: CreateOpportunityDto) => {
        const o = await service.create(who, dto);
        await service.publish(who, o.id);
        return o.id;
      };
      const backend = await make(
        OWNER,
        draft({ focusDomainId: ids.software, skillIds: [ids.node] }),
      );
      const data = await make(
        OTHER_COMPANY,
        draft({
          title: 'Junior Data Analyst',
          description: 'Analyse product data with SQL every day.',
          type: OpportunityType.ENTRY_LEVEL_JOB,
          skillIds: [ids.sql],
          location: null,
          isRemote: true,
          deadline: inDays(10),
        }),
      );
      const expired = await make(
        OWNER,
        draft({ title: 'QA Intern', description: 'Test everything we build.' }),
      );
      await repo.update(expired, { deadline: inDays(-1) });
      await service.create(OWNER, draft({ title: 'Secret draft listing' })); // never in search
      return { ...ctx, backend, data, expired };
    }
    const sort = { field: 'publishedAt' as const, direction: 'desc' as const };
    const titles = (r: { items: { title: string }[] }) => r.items.map((i) => i.title).sort();

    it('shows only published, open listings by default', async () => {
      const { service } = await withListings();
      expect(titles(await service.search({ openOnly: true }, 1, 20, sort))).toEqual([
        'Backend Developer Intern',
        'Junior Data Analyst',
      ]);
      const all = await service.search({ openOnly: false }, 1, 20, sort);
      expect(titles(all)).toContain('QA Intern');
      expect(all.items.find((i) => i.title === 'QA Intern')?.isOpen).toBe(false);
    });

    it('combines keyword and filters', async () => {
      const { service, ids } = await withListings();
      const q = (c: object) => service.search({ openOnly: true, ...c }, 1, 20, sort).then(titles);
      expect(await q({ q: 'SQL analyst' })).toEqual(['Junior Data Analyst']);
      expect(await q({ q: 'nestjs cobol' })).toEqual([]);
      expect(await q({ type: OpportunityType.ENTRY_LEVEL_JOB })).toEqual(['Junior Data Analyst']);
      expect(await q({ skillId: ids.node })).toEqual(['Backend Developer Intern']);
      expect(await q({ focusDomainId: ids.software })).toEqual(['Backend Developer Intern']);
      expect(await q({ isRemote: false, location: 'cai' })).toEqual(['Backend Developer Intern']);
      expect(await q({ deadlineBefore: inDays(15) })).toEqual(['Junior Data Analyst']);
    });

    it('sorts by deadline when asked', async () => {
      const { service } = await withListings();
      const res = await service.search({ openOnly: true }, 1, 20, {
        field: 'deadline',
        direction: 'asc',
      });
      expect(res.items.map((i) => i.title)).toEqual([
        'Junior Data Analyst',
        'Backend Developer Intern',
      ]);
    });

    it('public detail shows published listings only', async () => {
      const { service, backend } = await withListings();
      expect((await service.getPublic(backend)).description).toContain('REST APIs');
      const d = await service.create(OWNER, draft());
      expect(await code(service.getPublic(d.id))).toBe('NOT_FOUND');
    });
  });

  describe('saved listings', () => {
    it('saves idempotently, lists newest first, and unsaves', async () => {
      const { service, savedService } = await setup();
      const a = await service.create(OWNER, draft({ title: 'First listing' }));
      const b = await service.create(OWNER, draft({ title: 'Second listing' }));
      await service.publish(OWNER, a.id);
      await service.publish(OWNER, b.id);

      await savedService.save(STUDENT, a.id);
      await savedService.save(STUDENT, a.id);
      await savedService.save(STUDENT, b.id);
      const list = await savedService.list(STUDENT, 1, 20);
      expect(list.meta.total).toBe(2);
      expect(list.items.map((s) => s.opportunity.title)).toEqual([
        'Second listing',
        'First listing',
      ]);

      await service.close(OWNER, a.id);
      const afterClose = await savedService.list(STUDENT, 1, 20);
      expect(afterClose.items.find((s) => s.opportunity.id === a.id)?.opportunity.status).toBe(
        OpportunityStatus.CLOSED,
      );

      await savedService.unsave(STUDENT, a.id);
      await savedService.unsave(STUDENT, a.id);
      expect((await savedService.list(STUDENT, 1, 20)).meta.total).toBe(1);
    });

    it('cannot save a draft', async () => {
      const { service, savedService } = await setup();
      const d = await service.create(OWNER, draft());
      expect(await code(savedService.save(STUDENT, d.id))).toBe('NOT_FOUND');
    });
  });
});
