import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { OPPORTUNITY_LIMITS, OpportunityStatus } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { SavedOpportunityDto } from './dto/opportunity.dto';
import { OpportunityPresenter } from './opportunity.presenter';
import {
  OPPORTUNITIES_REPOSITORY,
  type OpportunitiesRepository,
} from './repositories/opportunities.repository';
import {
  SAVED_OPPORTUNITIES_REPOSITORY,
  type SavedOpportunitiesRepository,
} from './repositories/saved-opportunities.repository';

@Injectable()
export class SavedOpportunitiesService {
  constructor(
    @Inject(SAVED_OPPORTUNITIES_REPOSITORY) private readonly saved: SavedOpportunitiesRepository,
    @Inject(OPPORTUNITIES_REPOSITORY) private readonly opportunities: OpportunitiesRepository,
    private readonly presenter: OpportunityPresenter,
  ) {}

  /** Idempotent. Only listings a student can see (PUBLISHED) can be saved. */
  async save(student: AuthUser, opportunityId: string): Promise<void> {
    const opp = await this.opportunities.findById(opportunityId);
    if (opp?.status !== OpportunityStatus.PUBLISHED) throw AppError.notFound('Opportunity');
    if (await this.saved.find(student.id, opportunityId)) return;
    if ((await this.saved.countByStudent(student.id)) >= OPPORTUNITY_LIMITS.maxSaved) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        `You can save at most ${OPPORTUNITY_LIMITS.maxSaved} listings`,
      );
    }
    await this.saved.add(student.id, opportunityId);
  }

  /** Idempotent: removing something not saved is fine. */
  unsave(student: AuthUser, opportunityId: string): Promise<void> {
    return this.saved.remove(student.id, opportunityId);
  }

  async list(
    student: AuthUser,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<SavedOpportunityDto>> {
    const result = await this.saved.findPageByStudent(student.id, {
      page,
      limit,
      sort: { field: 'createdAt', direction: 'desc' },
    });
    const opps = await this.opportunities.findByIds(result.items.map((s) => s.opportunityId));
    const summaries = new Map((await this.presenter.summaries(opps)).map((s) => [s.id, s]));
    const items = result.items
      .filter((s) => summaries.has(s.opportunityId))
      .map((s) => ({
        savedAt: s.createdAt.toISOString(),
        opportunity: summaries.get(s.opportunityId)!,
      }));
    return PaginatedResult.of(items, result.total, page, limit);
  }
}
