import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { InMemoryCategoriesRepository } from '@modules/categories/repositories/in-memory-categories.repository';
import {
  AccountStatus,
  CategoryType,
  CompanyMemberRole,
  CompanyVerificationStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser } from '@shared/interfaces';
import { CompaniesService } from './companies.service';
import { InMemoryCompaniesRepository } from './repositories/in-memory-companies.repository';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const OWNER = user('owner-1', Role.COMPANY);
const RECRUITER = user('recruiter-1', Role.COMPANY);
const ADMIN = user('admin-1', Role.ADMIN);

async function setup() {
  const db = new InMemoryDatabase();
  const emitter = new EventEmitter2();
  const emitted: string[] = [];
  emitter.onAny((event) => emitted.push(String(event)));
  const categories = new CategoriesService(
    new InMemoryCategoriesRepository(db),
    new DomainEventsPublisher(new EventEmitter2()),
  );
  const repo = new InMemoryCompaniesRepository(db);
  const service = new CompaniesService(repo, new DomainEventsPublisher(emitter), categories);
  const it = await categories.create(CategoryType.INDUSTRY, 'Information Technology');
  const skill = await categories.create(CategoryType.SKILL, 'TypeScript');
  const company = await service.registerCompany({ ownerUserId: OWNER.id, name: 'Brightpath' });
  await repo.addMember({
    companyId: company.id,
    userId: RECRUITER.id,
    role: CompanyMemberRole.RECRUITER,
  });
  emitted.length = 0;
  return { service, company, emitted, industryId: it.id, skillId: skill.id };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

describe('CompaniesService', () => {
  it('shows my company with my role to every member', async () => {
    const { service } = await setup();
    expect((await service.getMyCompany(OWNER)).myRole).toBe(CompanyMemberRole.OWNER);
    expect((await service.getMyCompany(RECRUITER)).myRole).toBe(CompanyMemberRole.RECRUITER);
    expect(await code(service.getMyCompany(user('nobody', Role.COMPANY)))).toBe('NOT_FOUND');
  });

  it('lets only the OWNER edit the profile and validates the industry category', async () => {
    const { service, industryId, skillId } = await setup();
    expect(await code(service.updateMyCompany(RECRUITER, { description: 'x' }))).toBe('FORBIDDEN');
    expect(await code(service.updateMyCompany(OWNER, { industryId: skillId }))).toBe(
      'VALIDATION_FAILED',
    );

    const updated = await service.updateMyCompany(OWNER, {
      industryId,
      description: 'We build things',
    });
    expect(updated.industry?.id).toBe(industryId);
    expect(updated.description).toBe('We build things');
    expect((await service.updateMyCompany(OWNER, { description: null })).description).toBeNull();
  });

  it('locks the name once APPROVED', async () => {
    const { service, company } = await setup();
    await service.decideVerification(ADMIN, company.id, 'APPROVED', undefined);
    expect(await code(service.updateMyCompany(OWNER, { name: 'Renamed' }))).toBe(
      'BUSINESS_RULE_VIOLATION',
    );
    // sending the same name back is harmless (forms often resend every field)
    expect(
      await code(service.updateMyCompany(OWNER, { name: 'Brightpath', location: 'Cairo' })),
    ).toBe('resolved');
  });

  it('approves a pending company and emits company.verified', async () => {
    const { service, company, emitted } = await setup();
    const res = await service.decideVerification(ADMIN, company.id, 'APPROVED', undefined);
    expect(res.verificationStatus).toBe(CompanyVerificationStatus.APPROVED);
    expect(res.verifiedAt).not.toBeNull();
    expect(res.verifiedByUserId).toBe(ADMIN.id);
    expect(res.members).toHaveLength(2);
    expect(emitted).toContain(DomainEvent.COMPANY_VERIFIED);
    // decisions are final: APPROVED has no outgoing transitions
    expect(
      await code(service.decideVerification(ADMIN, company.id, 'REJECTED', 'Too late now')),
    ).toBe('INVALID_STATUS_TRANSITION');
  });

  it('rejects with a reason, then the owner can request verification again', async () => {
    const { service, company, emitted } = await setup();
    expect(await code(service.requestVerification(OWNER))).toBe('INVALID_STATUS_TRANSITION'); // already PENDING

    const rejected = await service.decideVerification(
      ADMIN,
      company.id,
      'REJECTED',
      'Website missing',
    );
    expect(rejected.rejectionReason).toBe('Website missing');
    expect(emitted).toContain(DomainEvent.COMPANY_REJECTED);

    expect(await code(service.requestVerification(RECRUITER))).toBe('FORBIDDEN');
    const again = await service.requestVerification(OWNER);
    expect(again.verificationStatus).toBe(CompanyVerificationStatus.PENDING);
    expect(again.rejectionReason).toBeNull();
    expect(emitted).toContain(DomainEvent.COMPANY_VERIFICATION_REQUESTED);
  });

  it('only exposes APPROVED companies publicly, without verification details', async () => {
    const { service, company } = await setup();
    expect(await code(service.getPublicCompany(company.id))).toBe('NOT_FOUND');
    await service.decideVerification(ADMIN, company.id, 'APPROVED', undefined);
    const pub = await service.getPublicCompany(company.id);
    expect(pub.name).toBe('Brightpath');
    expect(pub).not.toHaveProperty('verificationStatus');
  });

  it('filters the admin list by status', async () => {
    const { service } = await setup();
    await service.registerCompany({ ownerUserId: 'owner-2', name: 'Northwind' });
    const sort = { field: 'name' as const, direction: 'asc' as const };
    const pending = await service.adminList(
      { verificationStatus: CompanyVerificationStatus.PENDING },
      1,
      20,
      sort,
    );
    expect(pending.items.map((c) => c.name)).toEqual(['Brightpath', 'Northwind']);
    const approved = await service.adminList(
      { verificationStatus: CompanyVerificationStatus.APPROVED },
      1,
      20,
      sort,
    );
    expect(approved.items).toHaveLength(0);
  });
});
