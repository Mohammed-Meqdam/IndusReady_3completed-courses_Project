import { PageRequest, PageResult } from '@shared/interfaces';
import { SavedOpportunity } from '../entities/saved-opportunity.entity';

export const SAVED_OPPORTUNITIES_REPOSITORY = Symbol('SAVED_OPPORTUNITIES_REPOSITORY');

export interface SavedOpportunitiesRepository {
  find(studentUserId: string, opportunityId: string): Promise<SavedOpportunity | null>;
  /** Newest saves first (the sort in the page request is ignored). */
  findPageByStudent(
    studentUserId: string,
    page: PageRequest<SavedOpportunity>,
  ): Promise<PageResult<SavedOpportunity>>;
  countByStudent(studentUserId: string): Promise<number>;
  /** Idempotent: saving twice keeps one row. */
  add(studentUserId: string, opportunityId: string): Promise<SavedOpportunity>;
  /** Idempotent. */
  remove(studentUserId: string, opportunityId: string): Promise<void>;
  removeAllForOpportunity(opportunityId: string): Promise<void>;
}
