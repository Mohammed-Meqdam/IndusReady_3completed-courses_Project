import { OpportunityStatus, OpportunityType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Opportunity extends BaseEntity {
  companyId: string;
  /** The company member who created it (for history; any member who manages listings can edit). */
  createdByUserId: string;
  title: string;
  description: string;
  type: OpportunityType;
  status: OpportunityStatus;
  /** FOCUS_DOMAIN category. */
  focusDomainId: string | null;
  /** Required/expected skills (SKILL categories): used by search filters and recommendations. */
  skillIds: string[];
  /** Required unless the listing is remote. */
  location: string | null;
  isRemote: boolean;
  /** Applications are accepted only before this moment (BR-03). */
  deadline: Date;
  publishedAt: Date | null;
  closedAt: Date | null;
}
