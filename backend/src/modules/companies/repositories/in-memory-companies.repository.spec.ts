import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CompanyMemberRole, CompanyVerificationStatus } from '@shared/constants';
import { InMemoryCompaniesRepository } from './in-memory-companies.repository';

const newCompany = (name: string) => ({
  name,
  industryId: null,
  description: null,
  website: null,
  location: null,
  verificationStatus: CompanyVerificationStatus.PENDING,
  rejectionReason: null,
  verifiedAt: null,
  verifiedByUserId: null,
});

describe('InMemoryCompaniesRepository (company aggregate)', () => {
  let db: InMemoryDatabase;
  let repo: InMemoryCompaniesRepository;

  beforeEach(() => {
    db = new InMemoryDatabase();
    repo = new InMemoryCompaniesRepository(db);
  });

  it('creates a company with its OWNER membership', async () => {
    const { company, member } = await repo.createWithOwner(newCompany('Acme'), 'u1');
    expect(member).toMatchObject({
      companyId: company.id,
      userId: 'u1',
      role: CompanyMemberRole.OWNER,
    });
    await expect(repo.findMembershipByUserId('u1')).resolves.toMatchObject({
      companyId: company.id,
    });
  });

  it('supports several representatives per company', async () => {
    const { company } = await repo.createWithOwner(newCompany('Acme'), 'u1');
    await repo.addMember({
      companyId: company.id,
      userId: 'u2',
      role: CompanyMemberRole.RECRUITER,
    });
    expect((await repo.listMembers(company.id)).map((m) => m.role).sort()).toEqual([
      'OWNER',
      'RECRUITER',
    ]);
  });

  it('keeps a user in at most one company and leaves no orphan company on conflict', async () => {
    await repo.createWithOwner(newCompany('Acme'), 'u1');
    await expect(repo.createWithOwner(newCompany('Other'), 'u1')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(db.table(Tables.COMPANIES).count()).toBe(1);
  });

  it('filters and paginates for the admin list', async () => {
    await repo.createWithOwner(newCompany('Alpha Labs'), 'u1');
    const { company } = await repo.createWithOwner(newCompany('Beta Works'), 'u2');
    await repo.update(company.id, { verificationStatus: CompanyVerificationStatus.APPROVED });

    const pending = await repo.findPage({ verificationStatus: 'PENDING' }, { page: 1, limit: 10 });
    expect(pending.items.map((c) => c.name)).toEqual(['Alpha Labs']);
    const search = await repo.findPage({ search: 'beta' }, { page: 1, limit: 10 });
    expect(search.total).toBe(1);
  });
});
