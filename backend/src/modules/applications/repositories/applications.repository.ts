import { ApplicationStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { ApplicationStatusChange } from '../entities/application-status-change.entity';
import { Application } from '../entities/application.entity';

export const APPLICATIONS_REPOSITORY = Symbol('APPLICATIONS_REPOSITORY');

export interface ApplicationFilter {
  studentUserId?: string;
  companyId?: string;
  opportunityId?: string;
  status?: ApplicationStatus;
  cvDocumentId?: string;
}

export interface ApplicationsRepository {
  findById(id: string): Promise<Application | null>;
  findPage(
    filter: ApplicationFilter,
    page: PageRequest<Application>,
  ): Promise<PageResult<Application>>;
  /** Throws APPLICATION_DUPLICATE if the student already applied (unique student + listing). */
  create(input: CreateInput<Application>): Promise<Application>;
  update(id: string, patch: UpdateInput<Application>): Promise<Application | null>;
  count(filter: ApplicationFilter): Promise<number>;
  /** True if any application matches with a status in `statuses`. */
  exists(filter: ApplicationFilter, statuses?: readonly ApplicationStatus[]): Promise<boolean>;
  listOpportunityIdsByStudent(studentUserId: string): Promise<string[]>;

  addStatusChange(input: CreateInput<ApplicationStatusChange>): Promise<ApplicationStatusChange>;
  /** Oldest first. */
  listStatusChanges(applicationId: string): Promise<ApplicationStatusChange[]>;
}
