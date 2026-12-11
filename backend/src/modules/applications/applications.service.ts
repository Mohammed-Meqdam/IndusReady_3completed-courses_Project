import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { assertTransition } from '@common/utils/transition.util';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CompaniesService } from '@modules/companies/companies.service';
import { CompanyPolicy } from '@modules/companies/policies/company.policy';
import { DocumentDownload, DocumentsService } from '@modules/documents/documents.service';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { isOpenForApplications } from '@modules/opportunities/opportunity.rules';
import { StudentsService } from '@modules/students/students.service';
import {
  ACTIVE_APPLICATION_STATUSES,
  APPLICATION_TRANSITIONS,
  ApplicationStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser, SortOption } from '@shared/interfaces';
import {
  ApplyDto,
  CompanyApplicationDetailDto,
  CompanyApplicationDto,
  MyApplicationDetailDto,
  MyApplicationDto,
  StatusChangeDto,
} from './dto/application.dto';
import { Application } from './entities/application.entity';
import {
  APPLICATIONS_REPOSITORY,
  ApplicationFilter,
  type ApplicationsRepository,
} from './repositories/applications.repository';

export interface ListOptions {
  status?: ApplicationStatus;
  page: number;
  limit: number;
  sort: SortOption<Application>;
}

/** Next statuses `role` may set from `from`, read from the transition map. */
function allowedNext(from: ApplicationStatus, role: Role): ApplicationStatus[] {
  return Object.entries(APPLICATION_TRANSITIONS[from])
    .filter(([, roles]) => roles?.includes(role))
    .map(([to]) => to as ApplicationStatus);
}

@Injectable()
export class ApplicationsService {
  constructor(
    @Inject(APPLICATIONS_REPOSITORY) private readonly applications: ApplicationsRepository,
    private readonly opportunities: OpportunitiesService,
    private readonly companies: CompaniesService,
    private readonly students: StudentsService,
    private readonly documents: DocumentsService,
    private readonly events: DomainEventsPublisher,
  ) {}

  // --- Used by other modules -------------------------------------------------------------

  /** Listings the student has applied to in any status (recommendations skip them). */
  listAppliedOpportunityIds(studentUserId: string): Promise<string[]> {
    return this.applications.listOpportunityIdsByStudent(studentUserId);
  }

  /** Dashboard: number of applications per status. */
  async countByStatus(): Promise<Record<ApplicationStatus, number>> {
    const statuses = Object.values(ApplicationStatus);
    const counts = await Promise.all(statuses.map((status) => this.applications.count({ status })));
    return Object.fromEntries(statuses.map((s, i) => [s, counts[i]])) as Record<
      ApplicationStatus,
      number
    >;
  }

  // --- Student ------------------------------------------------------------------------------

  /** BR-03 (open listing) and BR-04 (once per listing, withdrawn included). */
  async apply(student: AuthUser, dto: ApplyDto): Promise<MyApplicationDetailDto> {
    const opp = await this.opportunities.findById(dto.opportunityId);
    if (!opp) throw AppError.notFound('Opportunity');
    if (!isOpenForApplications(opp)) throw new AppError('OPPORTUNITY_NOT_OPEN');
    // The DTO already requires it; checked again because the service is also called directly.
    if (!dto.cvDocumentId) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'cvDocumentId', message: 'A CV is required to apply' },
      ]);
    }
    await this.documents.requireOwnCv(student.id, dto.cvDocumentId);

    const application = await this.applications.create({
      opportunityId: opp.id,
      companyId: opp.companyId,
      studentUserId: student.id,
      status: ApplicationStatus.SUBMITTED,
      coverLetter: dto.coverLetter || null,
      cvDocumentId: dto.cvDocumentId,
    });
    await this.applications.addStatusChange({
      applicationId: application.id,
      fromStatus: null,
      toStatus: ApplicationStatus.SUBMITTED,
      changedByUserId: student.id,
      note: null,
    });
    await this.events.publish(
      DomainEvent.APPLICATION_SUBMITTED,
      { applicationId: application.id, opportunityId: opp.id, studentUserId: student.id },
      { actorId: student.id },
    );
    return this.toMyDetail(application);
  }

  async listMine(student: AuthUser, o: ListOptions): Promise<PaginatedResult<MyApplicationDto>> {
    const result = await this.applications.findPage(
      { studentUserId: student.id, status: o.status },
      { page: o.page, limit: o.limit, sort: o.sort },
    );
    return PaginatedResult.of(await this.toMine(result.items), result.total, o.page, o.limit);
  }

  async getMine(student: AuthUser, id: string): Promise<MyApplicationDetailDto> {
    return this.toMyDetail(await this.requireMine(student, id));
  }

  async withdraw(student: AuthUser, id: string): Promise<MyApplicationDetailDto> {
    const application = await this.requireMine(student, id);
    const updated = await this.changeStatus(
      application,
      ApplicationStatus.WITHDRAWN,
      student,
      Role.STUDENT,
      null,
    );
    await this.events.publish(
      DomainEvent.APPLICATION_WITHDRAWN,
      { applicationId: id, opportunityId: application.opportunityId, studentUserId: student.id },
      { actorId: student.id },
    );
    return this.toMyDetail(updated);
  }

  // --- Company (BR-05: own listings only) -------------------------------------------------

  async listForCompany(
    user: AuthUser,
    opportunityId: string | undefined,
    o: ListOptions,
  ): Promise<PaginatedResult<CompanyApplicationDto>> {
    const companyId = await this.requireListingManager(user);
    const filter: ApplicationFilter = { companyId, opportunityId, status: o.status };
    const result = await this.applications.findPage(filter, {
      page: o.page,
      limit: o.limit,
      sort: o.sort,
    });
    return PaginatedResult.of(
      await this.toCompanyViews(result.items),
      result.total,
      o.page,
      o.limit,
    );
  }

  async getForCompany(user: AuthUser, id: string): Promise<CompanyApplicationDetailDto> {
    return this.toCompanyDetail(await this.requireCompanys(user, id));
  }

  /** Through the transition map; the student is notified via application.status_changed. */
  async changeStatusByCompany(
    user: AuthUser,
    id: string,
    to: ApplicationStatus,
    note: string | undefined,
  ): Promise<CompanyApplicationDetailDto> {
    const application = await this.requireCompanys(user, id);
    const updated = await this.changeStatus(application, to, user, Role.COMPANY, note ?? null);
    await this.events.publish(
      DomainEvent.APPLICATION_STATUS_CHANGED,
      {
        applicationId: id,
        opportunityId: application.opportunityId,
        studentUserId: application.studentUserId,
        from: application.status,
        to,
      },
      { actorId: user.id },
    );
    return this.toCompanyDetail(updated);
  }

  /** BR-07: the CV attached to an application, while the application is active. */
  async openCv(user: AuthUser, id: string): Promise<DocumentDownload> {
    const application = await this.requireCompanys(user, id);
    if (!ACTIVE_APPLICATION_STATUSES.includes(application.status)) {
      throw AppError.notFound('CV');
    }
    return this.documents.openApplicationCv(application.studentUserId, application.cvDocumentId);
  }

  // --- Helpers --------------------------------------------------------------------------------

  private async changeStatus(
    application: Application,
    to: ApplicationStatus,
    actor: AuthUser,
    role: Role,
    note: string | null,
  ): Promise<Application> {
    assertTransition(APPLICATION_TRANSITIONS, application.status, to, role, 'Application');
    const updated = await this.applications.update(application.id, { status: to });
    await this.applications.addStatusChange({
      applicationId: application.id,
      fromStatus: application.status,
      toStatus: to,
      changedByUserId: actor.id,
      note,
    });
    return updated!;
  }

  private async requireMine(student: AuthUser, id: string): Promise<Application> {
    const application = await this.applications.findById(id);
    if (application?.studentUserId !== student.id) throw AppError.notFound('Application');
    return application;
  }

  private async requireListingManager(user: AuthUser): Promise<string> {
    const member = await this.companies.findMembership(user.id);
    if (!member) throw AppError.notFound('Company');
    if (!CompanyPolicy.canManageListings(member, member.companyId)) {
      throw new AppError('FORBIDDEN', 'Your company role cannot manage applicants');
    }
    return member.companyId;
  }

  /** An application to one of the caller's company's listings, else 404. */
  private async requireCompanys(user: AuthUser, id: string): Promise<Application> {
    const companyId = await this.requireListingManager(user);
    const application = await this.applications.findById(id);
    if (application?.companyId !== companyId) throw AppError.notFound('Application');
    return application;
  }

  private async history(applicationId: string): Promise<StatusChangeDto[]> {
    return (await this.applications.listStatusChanges(applicationId)).map((h) => ({
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      changedAt: h.createdAt.toISOString(),
    }));
  }

  private async toMine(items: Application[]): Promise<MyApplicationDto[]> {
    const opps = await this.opportunities.findByIds(items.map((a) => a.opportunityId));
    const summaries = new Map((await this.opportunities.toSummaries(opps)).map((s) => [s.id, s]));
    return items.map((a) => ({
      id: a.id,
      status: a.status,
      opportunity: summaries.get(a.opportunityId)!,
      coverLetter: a.coverLetter,
      cvDocumentId: a.cvDocumentId,
      canWithdraw: allowedNext(a.status, Role.STUDENT).includes(ApplicationStatus.WITHDRAWN),
      submittedAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    }));
  }

  private async toMyDetail(a: Application): Promise<MyApplicationDetailDto> {
    const [mine] = await this.toMine([a]);
    return { ...mine, history: await this.history(a.id) };
  }

  private async toCompanyViews(items: Application[]): Promise<CompanyApplicationDto[]> {
    const [opps, profiles] = await Promise.all([
      this.opportunities.findByIds(items.map((a) => a.opportunityId)),
      this.students.findByUserIds(items.map((a) => a.studentUserId)),
    ]);
    const oppById = new Map(opps.map((o) => [o.id, o]));
    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));
    return items.map((a) => {
      const p = profileByUser.get(a.studentUserId);
      return {
        id: a.id,
        status: a.status,
        opportunity: { id: a.opportunityId, title: oppById.get(a.opportunityId)?.title ?? '' },
        student: {
          userId: a.studentUserId,
          firstName: p?.firstName ?? '',
          lastName: p?.lastName ?? '',
          headline: p?.headline ?? null,
        },
        coverLetter: a.coverLetter,
        allowedNextStatuses: allowedNext(a.status, Role.COMPANY),
        submittedAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      };
    });
  }

  private async toCompanyDetail(a: Application): Promise<CompanyApplicationDetailDto> {
    const [view] = await this.toCompanyViews([a]);
    return { ...view, history: await this.history(a.id) };
  }
}
