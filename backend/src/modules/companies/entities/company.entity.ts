import { CompanyVerificationStatus } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/**
 * A company. Who may act for it is NOT stored here: see CompanyMember (ADR 0004),
 * which allows several representatives per company.
 */
export interface Company extends BaseEntity {
  name: string;
  /** INDUSTRY category. */
  industryId: string | null;
  description: string | null;
  website: string | null;
  location: string | null;
  /** Must be APPROVED before publishing (BR-02). */
  verificationStatus: CompanyVerificationStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
  verifiedByUserId: string | null;
}
