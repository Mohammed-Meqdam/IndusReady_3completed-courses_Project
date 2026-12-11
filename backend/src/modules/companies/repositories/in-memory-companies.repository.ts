import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CompanyMemberRole } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { CompanyMember } from '../entities/company-member.entity';
import { Company } from '../entities/company.entity';
import { CompaniesRepository, CompanyFilter, CompanyWithMember } from './companies.repository';

@Injectable()
export class InMemoryCompaniesRepository implements CompaniesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get companies() {
    return this.db.table<Company>(Tables.COMPANIES);
  }

  private get members() {
    return this.db.table<CompanyMember>(Tables.COMPANY_MEMBERS);
  }

  findById(id: string): Promise<Company | null> {
    return Promise.resolve(this.companies.findById(id));
  }

  findByIds(ids: string[]): Promise<Company[]> {
    const wanted = new Set(ids);
    return Promise.resolve(this.companies.findMany((c) => wanted.has(c.id)));
  }

  findPage(filter: CompanyFilter, page: PageRequest<Company>): Promise<PageResult<Company>> {
    const search = filter.search?.toLowerCase();
    return Promise.resolve(
      this.companies.findPage(
        (c) =>
          (!filter.verificationStatus || c.verificationStatus === filter.verificationStatus) &&
          (!search || c.name.toLowerCase().includes(search)),
        page,
      ),
    );
  }

  count(filter: CompanyFilter): Promise<number> {
    return Promise.resolve(
      this.companies.count(
        (c) => !filter.verificationStatus || c.verificationStatus === filter.verificationStatus,
      ),
    );
  }

  update(id: string, patch: UpdateInput<Company>): Promise<Company | null> {
    return Promise.resolve(this.companies.update(id, patch));
  }

  async createWithOwner(
    input: CreateInput<Company>,
    ownerUserId: string,
  ): Promise<CompanyWithMember> {
    // Check before writing anything, so a failure leaves no orphan company.
    if (await this.findMembershipByUserId(ownerUserId)) {
      throw new AppError('CONFLICT', 'This account already belongs to a company');
    }
    const company = this.companies.insert(input);
    const member = this.members.insert({
      companyId: company.id,
      userId: ownerUserId,
      role: CompanyMemberRole.OWNER,
    });
    return { company, member };
  }

  findMembershipByUserId(userId: string): Promise<CompanyMember | null> {
    return Promise.resolve(this.members.findOne((m) => m.userId === userId));
  }

  listMembers(companyId: string): Promise<CompanyMember[]> {
    return Promise.resolve(this.members.findMany((m) => m.companyId === companyId));
  }

  async addMember(input: CreateInput<CompanyMember>): Promise<CompanyMember> {
    if (await this.findMembershipByUserId(input.userId)) {
      throw new AppError('CONFLICT', 'This account already belongs to a company');
    }
    return this.members.insert(input);
  }
}
