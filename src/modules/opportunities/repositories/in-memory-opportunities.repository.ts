import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { OpportunityStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Opportunity } from '../entities/opportunity.entity';
import { OpportunitiesRepository } from './opportunities.repository';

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
