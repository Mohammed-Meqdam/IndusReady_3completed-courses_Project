/**
 * Extension point for BR-07 ("a company sees a CV through an application to its
 * own listing"). The applications module (Phase 6) provides an implementation
 * under this token in a global module; until then no application-based access
 * exists. Kept as an optional injection so students never import applications
 * (which will import students: that would be a circular dependency).
 */
export const APPLICATION_ACCESS_CHECKER = Symbol('APPLICATION_ACCESS_CHECKER');

export interface ApplicationAccessChecker {
  /** True if the student has applied to any listing of this company. */
  hasAppliedToCompany(studentUserId: string, companyId: string): Promise<boolean>;
}
