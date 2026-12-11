import { Inject, Injectable, Optional } from '@nestjs/common';
import { CompaniesService } from '@modules/companies/companies.service';
import { CompanyVerificationStatus, ProfileVisibility, Role } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import {
  APPLICATION_ACCESS_CHECKER,
  type ApplicationAccessChecker,
} from './policies/student-access';
import {
  STUDENT_PROFILES_REPOSITORY,
  type StudentProfilesRepository,
} from './repositories/student-profiles.repository';

/**
 * BR-07, in ONE place: who may see a student's profile and documents.
 * - the student themselves;
 * - an admin (profile moderation);
 * - a member of an APPROVED company, if the student chose VERIFIED_COMPANIES visibility,
 *   or (profile only) has an active application to that company's listing.
 *   The CV attached to an application is shared through the applications module.
 * Everyone else: no. Used by the students and documents modules.
 */
@Injectable()
export class StudentAccessService {
  constructor(
    @Inject(STUDENT_PROFILES_REPOSITORY) private readonly profiles: StudentProfilesRepository,
    private readonly companies: CompaniesService,
    @Optional()
    @Inject(APPLICATION_ACCESS_CHECKER)
    private readonly applications?: ApplicationAccessChecker,
  ) {}

  async canViewProfile(viewer: AuthUser, studentUserId: string): Promise<boolean> {
    if (viewer.id === studentUserId) return true;
    if (viewer.role === Role.ADMIN) return true;
    return this.companyMayView(viewer, studentUserId, true);
  }

  /**
   * Documents are stricter than the profile: admins are NOT included (least
   * privilege; documents can contain personal data). Revisit if moderation needs it.
   */
  async canViewDocuments(viewer: AuthUser, studentUserId: string): Promise<boolean> {
    if (viewer.id === studentUserId) return true;
    // An application shares only the CV attached to it (served by the applications
    // module), not every document: BR-07 "a company sees a CV through an application".
    return this.companyMayView(viewer, studentUserId, false);
  }

  private async companyMayView(
    viewer: AuthUser,
    studentUserId: string,
    viaApplications: boolean,
  ): Promise<boolean> {
    if (viewer.role !== Role.COMPANY) return false;

    const membership = await this.companies.findMembership(viewer.id);
    if (!membership) return false;
    const company = await this.companies.findById(membership.companyId);
    if (company?.verificationStatus !== CompanyVerificationStatus.APPROVED) return false;

    const profile = await this.profiles.findByUserId(studentUserId);
    if (!profile) return false;
    if (profile.profileVisibility === ProfileVisibility.VERIFIED_COMPANIES) return true;

    if (!viaApplications) return false;
    return (await this.applications?.hasAppliedToCompany(studentUserId, company.id)) ?? false;
  }
}
