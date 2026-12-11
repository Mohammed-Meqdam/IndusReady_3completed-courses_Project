import { BaseEntity } from '@shared/interfaces';

/** One per STUDENT user. Skills, documents, achievements and visibility come in Phase 4. */
export interface StudentProfile extends BaseEntity {
  userId: string;
  firstName: string;
  lastName: string;
  headline: string | null;
  focusDomain: string | null;
  location: string | null;
  graduationYear: number | null;
  /** Proposed multi-university support (see docs/db-requirements.md); null until agreed. */
  institutionId: string | null;
}
