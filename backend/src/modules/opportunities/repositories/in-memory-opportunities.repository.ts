import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { OpportunityStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Opportunity } from '../entities/opportunity.entity';
import { OpportunitiesRepository, OpportunityAdminFilter } from './opportunities.repository';

const matches = (o: Opportunity, f: OpportunityAdminFilter) =>
  (!f.status || o.status === f.status) &&
  (!f.companyId || o.companyId === f.companyId) &&
  (!f.title || o.title.toLowerCase().includes(f.title.toLowerCase())) &&
  (!f.openAt || (o.status === OpportunityStatus.PUBLISHED && o.deadline > f.openAt));

@Injectable()
export class InMemoryOpportunitiesRepository implements OpportunitiesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Opportunity>(Tables.OPPORTUNITIES);
  }

  findById(id: string): Promise<Opportunity | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findByIds(ids: string[]): Promise<Opportunity[]> {
    const wanted = new Set(ids);
    return Promise.resolve(this.table.findMany((o) => wanted.has(o.id)));
  }

  findPageByCompany(
    companyId: string,
    status: OpportunityStatus | undefined,
    page: PageRequest<Opportunity>,
  ): Promise<PageResult<Opportunity>> {
    return Promise.resolve(
      this.table.findPage(
        (o) => o.companyId === companyId && (!status || o.status === status),
        page,
      ),
    );
  }

  findPage(
    filter: OpportunityAdminFilter,
    page: PageRequest<Opportunity>,
  ): Promise<PageResult<Opportunity>> {
    return Promise.resolve(this.table.findPage((o) => matches(o, filter), page));
  }

  count(filter: OpportunityAdminFilter): Promise<number> {
    return Promise.resolve(this.table.count((o) => matches(o, filter)));
  }

  create(input: CreateInput<Opportunity>): Promise<Opportunity> {
    return Promise.resolve(this.table.insert(input));
  }

  update(id: string, patch: UpdateInput<Opportunity>): Promise<Opportunity | null> {
    return Promise.resolve(this.table.update(id, patch));
  }

  delete(id: string): Promise<void> {
    this.table.delete(id);
    return Promise.resolve();
  }
}
