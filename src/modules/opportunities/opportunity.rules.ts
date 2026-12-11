import { OpportunityStatus } from '@shared/constants';
import { Opportunity } from './entities/opportunity.entity';

/** BR-03: only PUBLISHED listings whose deadline is still ahead accept applications. */
export function isOpenForApplications(
  o: Pick<Opportunity, 'status' | 'deadline'>,
  now = new Date(),
): boolean {
  return o.status === OpportunityStatus.PUBLISHED && o.deadline > now;
}

/** Listings can be edited while being prepared or live; not while under review or once closed. */
export const EDITABLE_STATUSES: readonly OpportunityStatus[] = [
  OpportunityStatus.DRAFT,
  OpportunityStatus.REJECTED,
  OpportunityStatus.PUBLISHED,
];
