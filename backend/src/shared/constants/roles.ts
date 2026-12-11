import { ValueOf } from './enum.util';

export const Role = {
  STUDENT: 'STUDENT',
  COMPANY: 'COMPANY',
  /** Never created through public registration (BR-09). */
  ADMIN: 'ADMIN',
} as const;
export type Role = ValueOf<typeof Role>;

/** Roles a visitor may choose when registering (BR-09: never ADMIN). */
export const SELF_REGISTRATION_ROLES = [Role.STUDENT, Role.COMPANY] as const;

/**
 * A user's role INSIDE a company (several representatives per company, ADR 0004).
 * OWNER: manages the company profile and its members. RECRUITER: manages listings
 * and applicants. Both have the platform role COMPANY.
 */
export const CompanyMemberRole = {
  OWNER: 'OWNER',
  RECRUITER: 'RECRUITER',
} as const;
export type CompanyMemberRole = ValueOf<typeof CompanyMemberRole>;
