import { CompanyMemberRole } from '@shared/constants';
import { CompanyMember } from '../entities/company-member.entity';
import { CompanyPolicy } from './company.policy';

const member = (role: CompanyMemberRole, companyId = 'c1'): CompanyMember => ({
  id: 'm',
  companyId,
  userId: 'u',
  role,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('CompanyPolicy (BR-05, ADR 0004)', () => {
  it('only an OWNER of THIS company may manage the company', () => {
    expect(CompanyPolicy.canManageCompany(member('OWNER'), 'c1')).toBe(true);
    expect(CompanyPolicy.canManageCompany(member('RECRUITER'), 'c1')).toBe(false);
    expect(CompanyPolicy.canManageCompany(member('OWNER', 'other'), 'c1')).toBe(false);
    expect(CompanyPolicy.canManageCompany(null, 'c1')).toBe(false);
  });

  it('OWNERs and RECRUITERs of THIS company may manage listings', () => {
    expect(CompanyPolicy.canManageListings(member('OWNER'), 'c1')).toBe(true);
    expect(CompanyPolicy.canManageListings(member('RECRUITER'), 'c1')).toBe(true);
    expect(CompanyPolicy.canManageListings(member('RECRUITER', 'other'), 'c1')).toBe(false);
  });
});
