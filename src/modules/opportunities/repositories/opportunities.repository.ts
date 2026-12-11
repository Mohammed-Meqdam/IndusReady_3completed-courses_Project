import { OpportunityStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Opportunity } from '../entities/opportunity.entity';

export const OPPORTUNITIES_REPOSITORY = Symbol('OPPORTUNITIES_REPOSITORY');

/** Plain storage for listings. Public search goes through OpportunitySearch instead. */
export interface OpportunitiesRepository {
  findById(id: string): Promise<Opportunity | null>;
  findByIds(ids: string[]): Promise<Opportunity[]>;
  findPageByCompany(
    companyId: string,
    status: OpportunityStatus | undefined,
    page: PageRequest<Opportunity>,
  ): Promise<PageResult<Opportunity>>;
  create(input: CreateInput<Opportunity>): Promise<Opportunity>;
  update(id: string, patch: UpdateInput<Opportunity>): Promise<Opportunity | null>;
  delete(id: string): Promise<void>;
}
