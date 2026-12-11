import { ApplicationStatus } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/** A student's application to a listing. Unique (studentUserId, opportunityId): BR-04. */
export interface Application extends BaseEntity {
  opportunityId: string;
  /** Copied from the listing so company-side lists and access checks need no join. */
  companyId: string;
  studentUserId: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  /**
   * The CV sent with the application (required, FR-25) and shared with this company only.
   * Locked: CVs are never overwritten, and can't be deleted while the application is active.
   */
  cvDocumentId: string;
}
