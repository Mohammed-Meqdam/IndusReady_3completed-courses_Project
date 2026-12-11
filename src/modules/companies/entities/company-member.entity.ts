import { CompanyMemberRole } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/**
 * Links a COMPANY-role user to the company they act for (ADR 0004).
 * Unique (companyId, userId). For now a user belongs to at most ONE company
 * (unique userId); that rule can be relaxed later without changing this shape.
 */
export interface CompanyMember extends BaseEntity {
  companyId: string;
  userId: string;
  role: CompanyMemberRole;
}
