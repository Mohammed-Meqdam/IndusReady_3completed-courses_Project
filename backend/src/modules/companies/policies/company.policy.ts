import { CompanyMemberRole } from '@shared/constants';
import { CompanyMember } from '../entities/company-member.entity';

/**
 * Who may do what inside a company (BR-05 + ADR 0004). Pure functions: easy to
 * test, and the single place to change when permissions evolve.
 */
export const CompanyPolicy = {
  /** Edit the company profile, request verification, manage members. */
  canManageCompany(member: CompanyMember | null, companyId: string): boolean {
    return member?.companyId === companyId && member.role === CompanyMemberRole.OWNER;
  },

  /** Create/edit listings and handle applicants (Phases 5-6). */
  canManageListings(member: CompanyMember | null, companyId: string): boolean {
    return (
      member?.companyId === companyId &&
      (member.role === CompanyMemberRole.OWNER || member.role === CompanyMemberRole.RECRUITER)
    );
  },
};
