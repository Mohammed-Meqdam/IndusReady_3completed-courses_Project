import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { assertTransition } from '@common/utils/transition.util';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { CompaniesService } from '@modules/companies/companies.service';
import { CompanyPolicy } from '@modules/companies/policies/company.policy';
import {
  CategoryType,
  CompanyVerificationStatus,
  OPPORTUNITY_TRANSITIONS,
  OpportunityStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser, SortOption } from '@shared/interfaces';
import {
  CreateOpportunityDto,
  OpportunityResponseDto,
  OpportunitySummaryDto,
  UpdateOpportunityDto,
} from './dto/opportunity.dto';
import { Opportunity } from './entities/opportunity.entity';
import { OpportunityPresenter } from './opportunity.presenter';
import { EDITABLE_STATUSES } from './opportunity.rules';
import {
  OPPORTUNITIES_REPOSITORY,
  type OpportunitiesRepository,
  OpportunityAdminFilter,
} from './repositories/opportunities.repository';

export type ModerationAction = 'TAKE_DOWN' | 'CLOSE';
import {
  SAVED_OPPORTUNITIES_REPOSITORY,
  type SavedOpportunitiesRepository,
} from './repositories/saved-opportunities.repository';
import {
  OPPORTUNITY_SEARCH,
  type OpportunitySearch,
  OpportunitySearchCriteria,
} from './search/opportunity-search';

@Injectable()
export class OpportunitiesService {
  constructor(
    @Inject(OPPORTUNITIES_REPOSITORY) private readonly opportunities: OpportunitiesRepository,
    @Inject(SAVED_OPPORTUNITIES_REPOSITORY) private readonly saved: SavedOpportunitiesRepository,
    @Inject(OPPORTUNITY_SEARCH) private readonly searchPort: OpportunitySearch,
    private readonly companies: CompaniesService,
    private readonly categories: CategoriesService,
    private readonly presenter: OpportunityPresenter,
    private readonly events: DomainEventsPublisher,
  ) {}

  // --- Used by other modules (applications, Phase 6) -----------------------------------

  findById(id: string): Promise<Opportunity | null> {
    return this.opportunities.findById(id);
  }

  findByIds(ids: string[]): Promise<Opportunity[]> {
    return ids.length ? this.opportunities.findByIds([...new Set(ids)]) : Promise.resolve([]);
  }

  /** Response summaries (company name, categories, isOpen) for listings loaded elsewhere. */
  toSummaries(opps: Opportunity[]): Promise<OpportunitySummaryDto[]> {
    return this.presenter.summaries(opps);
  }

  /**
   * Open listings to rank for recommendations, soonest deadline first. Capped: a
   * search engine would pre-filter by the student's skills instead (see RecommendationEngine).
   */
  async findOpenCandidates(max: number): Promise<Opportunity[]> {
    const result = await this.searchPort.search(
      { openOnly: true, now: new Date() },
      { page: 1, limit: max, sort: { field: 'deadline', direction: 'asc' } },
    );
    return result.items;
  }

  // --- Company: my company's listings (BR-05) --------------------------------------------

  async create(user: AuthUser, dto: CreateOpportunityDto): Promise<OpportunityResponseDto> {
    const companyId = await this.requireListingManager(user);
    const isRemote = dto.isRemote ?? false;
    this.assertFutureDeadline(dto.deadline);
    this.assertLocation(isRemote, dto.location ?? null);
    await this.assertCategories(dto.focusDomainId, dto.skillIds);

    // Drafts are allowed for PENDING companies too: they can prepare listings while
    // waiting for verification, and publish once approved (BR-02 is checked on publish).
    const created = await this.opportunities.create({
      companyId,
      createdByUserId: user.id,
      title: dto.title,
      description: dto.description,
      type: dto.type,
      status: OpportunityStatus.DRAFT,
      focusDomainId: dto.focusDomainId ?? null,
      skillIds: [...new Set(dto.skillIds ?? [])],
      location: dto.location || null,
      isRemote,
      deadline: dto.deadline,
      publishedAt: null,
      closedAt: null,
    });
    return this.presenter.detail(created);
  }

  async listMine(
    user: AuthUser,
    status: OpportunityStatus | undefined,
    page: number,
    limit: number,
    sort: SortOption<Opportunity>,
  ): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const companyId = await this.requireListingManager(user);
    const result = await this.opportunities.findPageByCompany(companyId, status, {
      page,
      limit,
      sort,
    });
    return PaginatedResult.of(
      await this.presenter.summaries(result.items),
      result.total,
      page,
      limit,
    );
  }

  async getMine(user: AuthUser, id: string): Promise<OpportunityResponseDto> {
    return this.presenter.detail(await this.requireOwnListing(user, id));
  }

  async updateMine(
    user: AuthUser,
    id: string,
    dto: UpdateOpportunityDto,
  ): Promise<OpportunityResponseDto> {
    const opp = await this.requireOwnListing(user, id);
    if (!EDITABLE_STATUSES.includes(opp.status)) {
      throw new AppError('BUSINESS_RULE_VIOLATION', `A ${opp.status} listing cannot be edited`);
    }
    if (dto.deadline !== undefined) this.assertFutureDeadline(dto.deadline);
    const isRemote = dto.isRemote ?? opp.isRemote;
    const location = dto.location === undefined ? opp.location : dto.location || null;
    this.assertLocation(isRemote, location);
    await this.assertCategories(dto.focusDomainId, dto.skillIds);

    const patch = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const updated = await this.opportunities.update(id, {
      ...patch,
      location,
      ...(dto.skillIds && { skillIds: [...new Set(dto.skillIds)] }),
    });
    return this.presenter.detail(updated!);
  }

  /** DRAFT -> PUBLISHED. BR-02: only an APPROVED company; the deadline must still be ahead. */
  async publish(user: AuthUser, id: string): Promise<OpportunityResponseDto> {
    const opp = await this.requireOwnListing(user, id);
    assertTransition(
      OPPORTUNITY_TRANSITIONS,
      opp.status,
      OpportunityStatus.PUBLISHED,
      Role.COMPANY,
      'Opportunity',
    );
    const company = await this.companies.findById(opp.companyId);
    if (company?.verificationStatus !== CompanyVerificationStatus.APPROVED) {
      throw new AppError('COMPANY_NOT_APPROVED');
    }
    if (opp.deadline <= new Date()) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        'The deadline has passed; set a new one before publishing',
      );
    }
    const updated = await this.opportunities.update(id, {
      status: OpportunityStatus.PUBLISHED,
      publishedAt: new Date(),
    });
    await this.events.publish(
      DomainEvent.OPPORTUNITY_PUBLISHED,
      { opportunityId: id, companyId: opp.companyId },
      { actorId: user.id },
    );
    return this.presenter.detail(updated!);
  }

  /** PUBLISHED -> CLOSED (final). Closed listings stay for history and existing applications. */
  async close(user: AuthUser, id: string): Promise<OpportunityResponseDto> {
    const opp = await this.requireOwnListing(user, id);
    assertTransition(
      OPPORTUNITY_TRANSITIONS,
      opp.status,
      OpportunityStatus.CLOSED,
      Role.COMPANY,
      'Opportunity',
    );
    const updated = await this.opportunities.update(id, {
      status: OpportunityStatus.CLOSED,
      closedAt: new Date(),
    });
    await this.events.publish(
      DomainEvent.OPPORTUNITY_CLOSED,
      { opportunityId: id, companyId: opp.companyId },
      { actorId: user.id },
    );
    return this.presenter.detail(updated!);
  }

  /** Only drafts: anything that was ever published may have applications, so it is closed instead. */
  async deleteMine(user: AuthUser, id: string): Promise<void> {
    const opp = await this.requireOwnListing(user, id);
    if (opp.status !== OpportunityStatus.DRAFT) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        'Only drafts can be deleted; close the listing instead',
      );
    }
    await this.opportunities.delete(id);
    await this.saved.removeAllForOpportunity(id);
  }

  /** REJECTED -> DRAFT, e.g. after an admin took the listing down: fix it, then publish again. */
  async revertToDraft(user: AuthUser, id: string): Promise<OpportunityResponseDto> {
    const opp = await this.requireOwnListing(user, id);
    assertTransition(
      OPPORTUNITY_TRANSITIONS,
      opp.status,
      OpportunityStatus.DRAFT,
      Role.COMPANY,
      'Opportunity',
    );
    return this.presenter.detail(
      (await this.opportunities.update(id, { status: OpportunityStatus.DRAFT }))!,
    );
  }

  // --- Admin moderation ------------------------------------------------------------------

  async adminList(
    filter: Omit<OpportunityAdminFilter, 'openAt'>,
    page: number,
    limit: number,
    sort: SortOption<Opportunity>,
  ): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const result = await this.opportunities.findPage(filter, { page, limit, sort });
    return PaginatedResult.of(
      await this.presenter.summaries(result.items),
      result.total,
      page,
      limit,
    );
  }

  async adminGet(id: string): Promise<OpportunityResponseDto> {
    const opp = await this.opportunities.findById(id);
    if (!opp) throw AppError.notFound('Opportunity');
    return this.presenter.detail(opp);
  }

  /**
   * TAKE_DOWN: PUBLISHED -> REJECTED (hidden; the company can fix it and publish again).
   * CLOSE: PUBLISHED -> CLOSED (final). Both keep the data (applications, history) and
   * emit opportunity.moderated: the company is notified and the audit log records it (BR-06).
   */
  async moderate(
    admin: AuthUser,
    id: string,
    action: ModerationAction,
    reason: string,
  ): Promise<OpportunityResponseDto> {
    const opp = await this.opportunities.findById(id);
    if (!opp) throw AppError.notFound('Opportunity');
    const to = action === 'CLOSE' ? OpportunityStatus.CLOSED : OpportunityStatus.REJECTED;
    assertTransition(OPPORTUNITY_TRANSITIONS, opp.status, to, Role.ADMIN, 'Opportunity');
    const updated = await this.opportunities.update(id, {
      status: to,
      ...(to === OpportunityStatus.CLOSED && { closedAt: new Date() }),
    });
    await this.events.publish(
      DomainEvent.OPPORTUNITY_MODERATED,
      { opportunityId: id, companyId: opp.companyId, newStatus: to, reason },
      { actorId: admin.id },
    );
    return this.presenter.detail(updated!);
  }

  /** Dashboard: listings students can apply to right now. */
  countOpen(): Promise<number> {
    return this.opportunities.count({ openAt: new Date() });
  }

  // --- Public -------------------------------------------------------------------------------

  async search(
    criteria: Omit<OpportunitySearchCriteria, 'now'>,
    page: number,
    limit: number,
    sort: SortOption<Opportunity>,
  ): Promise<PaginatedResult<OpportunitySummaryDto>> {
    const now = new Date();
    const result = await this.searchPort.search({ ...criteria, now }, { page, limit, sort });
    return PaginatedResult.of(
      await this.presenter.summaries(result.items, now),
      result.total,
      page,
      limit,
    );
  }

  /** Published listings only (also after the deadline, shown with isOpen=false). */
  async getPublic(id: string): Promise<OpportunityResponseDto> {
    const opp = await this.opportunities.findById(id);
    if (opp?.status !== OpportunityStatus.PUBLISHED) throw AppError.notFound('Opportunity');
    return this.presenter.detail(opp);
  }

  // --- Helpers ---------------------------------------------------------------------------------

  /** The caller's company id, if they may manage its listings (OWNER or RECRUITER). */
  private async requireListingManager(user: AuthUser): Promise<string> {
    const member = await this.companies.findMembership(user.id);
    if (!member) throw AppError.notFound('Company');
    if (!CompanyPolicy.canManageListings(member, member.companyId)) {
      throw new AppError('FORBIDDEN', 'Your company role cannot manage listings');
    }
    return member.companyId;
  }

  /** BR-05: another company's listing looks like it doesn't exist. */
  private async requireOwnListing(user: AuthUser, id: string): Promise<Opportunity> {
    const companyId = await this.requireListingManager(user);
    const opp = await this.opportunities.findById(id);
    if (opp?.companyId !== companyId) throw AppError.notFound('Opportunity');
    return opp;
  }

  private assertFutureDeadline(deadline: Date): void {
    if (deadline <= new Date()) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'deadline', message: 'deadline must be in the future' },
      ]);
    }
  }

  private assertLocation(isRemote: boolean, location: string | null): void {
    if (!isRemote && !location) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'location', message: 'location is required unless the listing is remote' },
      ]);
    }
  }

  private async assertCategories(
    focusDomainId: string | null | undefined,
    skillIds: string[] | undefined,
  ) {
    if (focusDomainId)
      await this.categories.requireActive(
        [focusDomainId],
        CategoryType.FOCUS_DOMAIN,
        'focusDomainId',
      );
    if (skillIds?.length)
      await this.categories.requireActive(skillIds, CategoryType.SKILL, 'skillIds');
  }
}
