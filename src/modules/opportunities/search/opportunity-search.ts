import { OpportunityType } from '@shared/constants';
import { PageRequest, PageResult } from '@shared/interfaces';
import { Opportunity } from '../entities/opportunity.entity';

export const OPPORTUNITY_SEARCH = Symbol('OPPORTUNITY_SEARCH');

/** What a public search can ask for. The search only ever returns PUBLISHED listings. */
export interface OpportunitySearchCriteria {
  /** Free-text keywords; every word must match the title, description or location. */
  q?: string;
  type?: OpportunityType;
  focusDomainId?: string;
  /** Listings that need this skill. */
  skillId?: string;
  /** Case-insensitive part of the location. */
  location?: string;
  isRemote?: boolean;
  companyId?: string;
  deadlineAfter?: Date;
  deadlineBefore?: Date;
  /** Hide listings whose deadline has passed (default on the API). */
  openOnly: boolean;
  /** "Now" for openOnly, passed in so results are consistent and testable. */
  now: Date;
}

/**
 * Search port (Phase 5 requirement). In memory now; a database full-text index or a
 * search engine later, without touching the service or controllers.
 */
export interface OpportunitySearch {
  search(
    criteria: OpportunitySearchCriteria,
    page: PageRequest<Opportunity>,
  ): Promise<PageResult<Opportunity>>;
}
