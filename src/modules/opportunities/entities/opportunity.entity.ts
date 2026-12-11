import { OpportunityStatus, OpportunityType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Opportunity extends BaseEntity {
  companyId: string;
  title: string;
  description: string;
  type: OpportunityType;
  status: OpportunityStatus;
  focusDomain: string | null;
  location: string | null;
  isRemote: boolean;
  /** Applications are accepted only before this moment (BR-03). */
  deadline: Date;
  /** Skill / topic tags used by search and recommendations. */
  tags: string[];
  publishedAt: Date | null;
}
