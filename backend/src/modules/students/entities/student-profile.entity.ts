import { ProfileVisibility } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/** One per STUDENT user. Skills live in StudentSkill, achievements in Achievement. */
export interface StudentProfile extends BaseEntity {
  userId: string;
  firstName: string;
  lastName: string;
  headline: string | null;
  bio: string | null;
  /** FOCUS_DOMAIN category. */
  focusDomainId: string | null;
  location: string | null;
  graduationYear: number | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  /** BR-07: PRIVATE by default. */
  profileVisibility: ProfileVisibility;
  /** Proposed multi-university support (see docs/db-requirements.md); null until agreed. */
  institutionId: string | null;
}
