import { BaseEntity } from '@shared/interfaces';

/** A student's bookmark. Unique (studentUserId, opportunityId). */
export interface SavedOpportunity extends BaseEntity {
  studentUserId: string;
  opportunityId: string;
}
