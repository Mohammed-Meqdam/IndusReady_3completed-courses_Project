import { Inject, Injectable } from '@nestjs/common';
import type { DocumentUsageChecker } from '@modules/documents/policies/document-usage';
import type { ApplicationAccessChecker } from '@modules/students/policies/student-access';
import { ACTIVE_APPLICATION_STATUSES } from '@shared/constants';
import {
  APPLICATIONS_REPOSITORY,
  type ApplicationsRepository,
} from './repositories/applications.repository';

/**
 * The answers other modules need from applications, given through their own
 * extension-point tokens (so they never import this module):
 * - students (BR-07): an active application shares the profile with that company;
 * - documents: a CV used by an active application can't be deleted.
 */
@Injectable()
export class ApplicationsAccessChecker implements ApplicationAccessChecker, DocumentUsageChecker {
  constructor(
    @Inject(APPLICATIONS_REPOSITORY) private readonly applications: ApplicationsRepository,
  ) {}

  hasAppliedToCompany(studentUserId: string, companyId: string): Promise<boolean> {
    return this.applications.exists({ studentUserId, companyId }, ACTIVE_APPLICATION_STATUSES);
  }

  isCvInActiveUse(documentId: string): Promise<boolean> {
    return this.applications.exists({ cvDocumentId: documentId }, ACTIVE_APPLICATION_STATUSES);
  }
}
