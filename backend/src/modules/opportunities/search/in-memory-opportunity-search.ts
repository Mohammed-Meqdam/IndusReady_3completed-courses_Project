import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { OpportunityStatus } from '@shared/constants';
import { PageRequest, PageResult } from '@shared/interfaces';
import { Opportunity } from '../entities/opportunity.entity';
import { OpportunitySearch, OpportunitySearchCriteria } from './opportunity-search';

/** Simple filter-and-scan search over the in-memory table. Fine for demo data sizes. */
@Injectable()
export class InMemoryOpportunitySearch implements OpportunitySearch {
  constructor(private readonly db: InMemoryDatabase) {}

  search(
    c: OpportunitySearchCriteria,
    page: PageRequest<Opportunity>,
  ): Promise<PageResult<Opportunity>> {
    const words = (c.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const location = c.location?.toLowerCase();

    const matches = (o: Opportunity): boolean => {
      if (o.status !== OpportunityStatus.PUBLISHED) return false;
      if (c.openOnly && o.deadline <= c.now) return false;
      if (c.type && o.type !== c.type) return false;
      if (c.focusDomainId && o.focusDomainId !== c.focusDomainId) return false;
      if (c.skillId && !o.skillIds.includes(c.skillId)) return false;
      if (c.companyId && o.companyId !== c.companyId) return false;
      if (c.isRemote !== undefined && o.isRemote !== c.isRemote) return false;
      if (location && !(o.location ?? '').toLowerCase().includes(location)) return false;
      if (c.deadlineAfter && o.deadline < c.deadlineAfter) return false;
      if (c.deadlineBefore && o.deadline > c.deadlineBefore) return false;
      if (words.length) {
        const text = `${o.title} ${o.description} ${o.location ?? ''}`.toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
      }
      return true;
    };

    return Promise.resolve(
      this.db.table<Opportunity>(Tables.OPPORTUNITIES).findPage(matches, page),
    );
  }
}
