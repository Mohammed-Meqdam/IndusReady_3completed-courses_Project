import { CompanyVerificationStatus } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Company extends BaseEntity {
  /** The COMPANY-role user who manages this company (BR-05 ownership). */
  ownerUserId: string;
  name: string;
  industry: string | null;
  description: string | null;
  website: string | null;
  location: string | null;
  /** Must be APPROVED before publishing (BR-02). */
  verificationStatus: CompanyVerificationStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
  verifiedByUserId: string | null;
}
