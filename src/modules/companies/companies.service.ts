import { Inject, Injectable } from '@nestjs/common';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CompanyVerificationStatus } from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { Company } from './entities/company.entity';
import {
  COMPANIES_REPOSITORY,
  type CompaniesRepository,
} from './repositories/companies.repository';

export interface RegisterCompanyInput {
  ownerUserId: string;
  name: string;
  industry?: string | null;
  website?: string | null;
  location?: string | null;
}

/** Companies. Profile editing and admin verification arrive in Phase 4. */
@Injectable()
export class CompaniesService {
  constructor(
    @Inject(COMPANIES_REPOSITORY) private readonly companies: CompaniesRepository,
    private readonly events: DomainEventsPublisher,
  ) {}

  /** A new company starts PENDING: it can't publish until an admin approves it (BR-02). */
  async registerCompany(input: RegisterCompanyInput): Promise<Company> {
    const company = await this.companies.create({
      ownerUserId: input.ownerUserId,
      name: input.name,
      industry: input.industry ?? null,
      description: null,
      website: input.website ?? null,
      location: input.location ?? null,
      verificationStatus: CompanyVerificationStatus.PENDING,
      rejectionReason: null,
      verifiedAt: null,
      verifiedByUserId: null,
    });
    await this.events.publish(
      DomainEvent.COMPANY_VERIFICATION_REQUESTED,
      { companyId: company.id },
      { actorId: input.ownerUserId },
    );
    return company;
  }

  findByOwnerUserId(ownerUserId: string): Promise<Company | null> {
    return this.companies.findByOwnerUserId(ownerUserId);
  }
}
