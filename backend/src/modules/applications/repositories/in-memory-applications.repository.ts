import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { ApplicationStatus } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { ApplicationStatusChange } from '../entities/application-status-change.entity';
import { Application } from '../entities/application.entity';
import { ApplicationFilter, ApplicationsRepository } from './applications.repository';

const matches = (a: Application, f: ApplicationFilter) =>
  (!f.studentUserId || a.studentUserId === f.studentUserId) &&
  (!f.companyId || a.companyId === f.companyId) &&
  (!f.opportunityId || a.opportunityId === f.opportunityId) &&
  (!f.status || a.status === f.status) &&
  (!f.cvDocumentId || a.cvDocumentId === f.cvDocumentId);

@Injectable()
export class InMemoryApplicationsRepository implements ApplicationsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Application>(Tables.APPLICATIONS);
  }

  private get history() {
    return this.db.table<ApplicationStatusChange>(Tables.APPLICATION_STATUS_CHANGES);
  }

  findById(id: string): Promise<Application | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findPage(
    filter: ApplicationFilter,
    page: PageRequest<Application>,
  ): Promise<PageResult<Application>> {
    return Promise.resolve(this.table.findPage((a) => matches(a, filter), page));
  }

  create(input: CreateInput<Application>): Promise<Application> {
    // Mirrors the unique (student_user_id, opportunity_id) index (BR-04).
    if (
      this.table.findOne(
        (a) => a.studentUserId === input.studentUserId && a.opportunityId === input.opportunityId,
      )
    ) {
      return Promise.reject(new AppError('APPLICATION_DUPLICATE'));
    }
    return Promise.resolve(this.table.insert(input));
  }

  update(id: string, patch: UpdateInput<Application>): Promise<Application | null> {
    return Promise.resolve(this.table.update(id, patch));
  }

  count(filter: ApplicationFilter): Promise<number> {
    return Promise.resolve(this.table.count((a) => matches(a, filter)));
  }

  exists(filter: ApplicationFilter, statuses?: readonly ApplicationStatus[]): Promise<boolean> {
    return Promise.resolve(
      this.table.count((a) => matches(a, filter) && (!statuses || statuses.includes(a.status))) > 0,
    );
  }

  listOpportunityIdsByStudent(studentUserId: string): Promise<string[]> {
    return Promise.resolve(
      this.table.findMany((a) => a.studentUserId === studentUserId).map((a) => a.opportunityId),
    );
  }

  addStatusChange(input: CreateInput<ApplicationStatusChange>): Promise<ApplicationStatusChange> {
    return Promise.resolve(this.history.insert(input));
  }

  listStatusChanges(applicationId: string): Promise<ApplicationStatusChange[]> {
    // findMany keeps insertion order, which is chronological.
    return Promise.resolve(this.history.findMany((h) => h.applicationId === applicationId));
  }
}
