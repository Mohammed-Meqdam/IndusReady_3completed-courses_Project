import { CompanyVerificationStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { CompanyMember } from '../entities/company-member.entity';
import { Company } from '../entities/company.entity';

export const COMPANIES_REPOSITORY = Symbol('COMPANIES_REPOSITORY');

export interface CompanyWithMember {
  company: Company;
  member: CompanyMember;
}

export interface CompanyFilter {
  verificationStatus?: CompanyVerificationStatus;
  /** Case-insensitive substring of the name. */
  search?: string;
}

/**
 * Persistence port for the Company aggregate: a company AND its memberships.
 * They live behind one repository so multi-row changes (e.g. create company +
 * owner) can be one transaction in the Prisma implementation.
 */
export interface CompaniesRepository {
  findById(id: string): Promise<Company | null>;
  findByIds(ids: string[]): Promise<Company[]>;
  findPage(filter: CompanyFilter, page: PageRequest<Company>): Promise<PageResult<Company>>;
  count(filter: CompanyFilter): Promise<number>;
  update(id: string, patch: UpdateInput<Company>): Promise<Company | null>;

  /** Creates the company and its first member (OWNER) together. */
  createWithOwner(company: CreateInput<Company>, ownerUserId: string): Promise<CompanyWithMember>;

  /** The membership of a user (a user belongs to at most one company for now). */
  findMembershipByUserId(userId: string): Promise<CompanyMember | null>;
  listMembers(companyId: string): Promise<CompanyMember[]>;
  /** Throws CONFLICT if the user already belongs to a company. */
  addMember(input: CreateInput<CompanyMember>): Promise<CompanyMember>;
}
