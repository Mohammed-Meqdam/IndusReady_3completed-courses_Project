import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { assertTransition } from '@common/utils/transition.util';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import {
  COMPANY_VERIFICATION_TRANSITIONS,
  CategoryType,
  CompanyVerificationStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser, SortOption } from '@shared/interfaces';
import {
  AdminCompanyResponseDto,
  CompanyResponseDto,
  MyCompanyResponseDto,
  PublicCompanyResponseDto,
  UpdateCompanyDto,
} from './dto/company.dto';
import { CompanyMember } from './entities/company-member.entity';
import { Company } from './entities/company.entity';
import { CompanyPolicy } from './policies/company.policy';
import {
  COMPANIES_REPOSITORY,
  type CompaniesRepository,
  CompanyFilter,
} from './repositories/companies.repository';

export interface RegisterCompanyInput {
  ownerUserId: string;
  name: string;
  industryId?: string | null;
  website?: string | null;
  location?: string | null;
}

export type VerificationDecision = Extract<CompanyVerificationStatus, 'APPROVED' | 'REJECTED'>;

@Injectable()
export class CompaniesService {
  constructor(
    @Inject(COMPANIES_REPOSITORY) private readonly companies: CompaniesRepository,
    private readonly events: DomainEventsPublisher,
    private readonly categories: CategoriesService,
  ) {}

  // --- Used by other modules ---------------------------------------------------

  /**
   * A new company starts PENDING: it can't publish until an admin approves it (BR-02).
   * The registering user becomes its OWNER (more members later, ADR 0004).
   */
  async registerCompany(input: RegisterCompanyInput): Promise<Company> {
    if (input.industryId) {
      await this.categories.requireActive([input.industryId], CategoryType.INDUSTRY, 'industryId');
    }
    const { company } = await this.companies.createWithOwner(
      {
        name: input.name,
        industryId: input.industryId ?? null,
        description: null,
        website: input.website ?? null,
        location: input.location ?? null,
        verificationStatus: CompanyVerificationStatus.PENDING,
        rejectionReason: null,
        verifiedAt: null,
        verifiedByUserId: null,
      },
      input.ownerUserId,
    );
    await this.events.publish(
      DomainEvent.COMPANY_VERIFICATION_REQUESTED,
      { companyId: company.id },
      { actorId: input.ownerUserId },
    );
    return company;
  }

  findById(id: string): Promise<Company | null> {
    return this.companies.findById(id);
  }

  findByIds(ids: string[]): Promise<Company[]> {
    return ids.length ? this.companies.findByIds([...new Set(ids)]) : Promise.resolve([]);
  }

  /** Dashboard counts; no status = all companies. */
  count(verificationStatus?: CompanyVerificationStatus): Promise<number> {
    return this.companies.count({ verificationStatus });
  }

  /** The company membership of a user, or null if the user isn't a company representative. */
  findMembership(userId: string): Promise<CompanyMember | null> {
    return this.companies.findMembershipByUserId(userId);
  }

  listMembers(companyId: string): Promise<CompanyMember[]> {
    return this.companies.listMembers(companyId);
  }

  // --- The representative's own company ------------------------------------------

  async getMyCompany(user: AuthUser): Promise<MyCompanyResponseDto> {
    const { company, member } = await this.requireMyCompany(user);
    return { ...(await this.toResponse(company)), myRole: member.role };
  }

  /** OWNER only. The name of an APPROVED company is locked: it is what the admin verified. */
  async updateMyCompany(user: AuthUser, dto: UpdateCompanyDto): Promise<MyCompanyResponseDto> {
    const { company, member } = await this.requireMyCompany(user);
    if (!CompanyPolicy.canManageCompany(member, company.id)) {
      throw new AppError('FORBIDDEN', 'Only the company owner can edit the company profile');
    }
    if (
      dto.name !== undefined &&
      dto.name !== company.name &&
      company.verificationStatus === CompanyVerificationStatus.APPROVED
    ) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        'The name of an approved company cannot be changed; contact an administrator',
      );
    }
    if (dto.industryId) {
      await this.categories.requireActive([dto.industryId], CategoryType.INDUSTRY, 'industryId');
    }
    const patch = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const updated = await this.companies.update(company.id, patch);
    return { ...(await this.toResponse(updated!)), myRole: member.role };
  }

  /** OWNER asks for verification again after a rejection (REJECTED -> PENDING). */
  async requestVerification(user: AuthUser): Promise<MyCompanyResponseDto> {
    const { company, member } = await this.requireMyCompany(user);
    if (!CompanyPolicy.canManageCompany(member, company.id)) {
      throw new AppError('FORBIDDEN', 'Only the company owner can request verification');
    }
    assertTransition(
      COMPANY_VERIFICATION_TRANSITIONS,
      company.verificationStatus,
      CompanyVerificationStatus.PENDING,
      Role.COMPANY,
      'Company verification',
    );
    const updated = await this.companies.update(company.id, {
      verificationStatus: CompanyVerificationStatus.PENDING,
      rejectionReason: null,
    });
    await this.events.publish(
      DomainEvent.COMPANY_VERIFICATION_REQUESTED,
      { companyId: company.id },
      { actorId: user.id },
    );
    return { ...(await this.toResponse(updated!)), myRole: member.role };
  }

  // --- Public ----------------------------------------------------------------------

  /** Only APPROVED companies are public; others look like they don't exist. */
  async getPublicCompany(id: string): Promise<PublicCompanyResponseDto> {
    const company = await this.companies.findById(id);
    if (company?.verificationStatus !== CompanyVerificationStatus.APPROVED) {
      throw AppError.notFound('Company');
    }
    const {
      id: cid,
      name,
      industry,
      description,
      website,
      location,
    } = await this.toResponse(company);
    return { id: cid, name, industry, description, website, location };
  }

  // --- Admin -------------------------------------------------------------------------

  async adminList(
    filter: CompanyFilter,
    page: number,
    limit: number,
    sort: SortOption<Company>,
  ): Promise<PaginatedResult<CompanyResponseDto>> {
    const result = await this.companies.findPage(filter, { page, limit, sort });
    const items = await Promise.all(result.items.map((c) => this.toResponse(c)));
    return PaginatedResult.of(items, result.total, result.page, result.limit);
  }

  async adminGet(id: string): Promise<AdminCompanyResponseDto> {
    const company = await this.companies.findById(id);
    if (!company) throw AppError.notFound('Company');
    const members = await this.companies.listMembers(id);
    return {
      ...(await this.toResponse(company)),
      verifiedByUserId: company.verifiedByUserId,
      members: members.map((m) => ({
        userId: m.userId,
        role: m.role,
        since: m.createdAt.toISOString(),
      })),
    };
  }

  /** Approve or reject a PENDING company. A rejection needs a reason the company can act on. */
  async decideVerification(
    admin: AuthUser,
    id: string,
    decision: VerificationDecision,
    reason: string | undefined,
  ): Promise<AdminCompanyResponseDto> {
    const company = await this.companies.findById(id);
    if (!company) throw AppError.notFound('Company');
    assertTransition(
      COMPANY_VERIFICATION_TRANSITIONS,
      company.verificationStatus,
      decision,
      Role.ADMIN,
      'Company verification',
    );

    const approved = decision === CompanyVerificationStatus.APPROVED;
    await this.companies.update(id, {
      verificationStatus: decision,
      rejectionReason: approved ? null : (reason ?? null),
      verifiedAt: approved ? new Date() : null,
      verifiedByUserId: admin.id,
    });

    // Feeds notifications now-ish (Phase 6) and the audit log (Phase 7, BR-06).
    if (approved) {
      await this.events.publish(
        DomainEvent.COMPANY_VERIFIED,
        { companyId: id },
        { actorId: admin.id },
      );
    } else {
      await this.events.publish(
        DomainEvent.COMPANY_REJECTED,
        { companyId: id, reason: reason ?? '' },
        { actorId: admin.id },
      );
    }
    return this.adminGet(id);
  }

  // --- Helpers ---------------------------------------------------------------------------

  private async requireMyCompany(
    user: AuthUser,
  ): Promise<{ company: Company; member: CompanyMember }> {
    const member = await this.companies.findMembershipByUserId(user.id);
    const company = member ? await this.companies.findById(member.companyId) : null;
    if (!member || !company) throw AppError.notFound('Company');
    return { company, member };
  }

  private async toResponse(c: Company): Promise<CompanyResponseDto> {
    const [industry] = c.industryId ? await this.categories.findByIds([c.industryId]) : [];
    return {
      id: c.id,
      name: c.name,
      industry: industry ? CategoryRefDto.from(industry) : null,
      description: c.description,
      website: c.website,
      location: c.location,
      verificationStatus: c.verificationStatus,
      rejectionReason: c.rejectionReason,
      verifiedAt: c.verifiedAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  }
}
