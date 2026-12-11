import { Injectable } from '@nestjs/common';
import { CategoriesService } from '@modules/categories/categories.service';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import { CompaniesService } from '@modules/companies/companies.service';
import { OpportunityResponseDto, OpportunitySummaryDto } from './dto/opportunity.dto';
import { Opportunity } from './entities/opportunity.entity';
import { isOpenForApplications } from './opportunity.rules';

/**
 * Turns listings into response DTOs, loading company names and categories in one
 * batch per page (no lookup per row: that would be N+1 queries on a real database).
 */
@Injectable()
export class OpportunityPresenter {
  constructor(
    private readonly companies: CompaniesService,
    private readonly categories: CategoriesService,
  ) {}

  async summaries(opps: Opportunity[], now = new Date()): Promise<OpportunitySummaryDto[]> {
    const [companies, categories] = await Promise.all([
      this.companies.findByIds(opps.map((o) => o.companyId)),
      this.categories.findByIds([
        ...new Set(
          opps.flatMap((o) => [...o.skillIds, ...(o.focusDomainId ? [o.focusDomainId] : [])]),
        ),
      ]),
    ]);
    const companyById = new Map(companies.map((c) => [c.id, c]));
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const ref = (id: string) => {
      const c = categoryById.get(id);
      return c ? CategoryRefDto.from(c) : null;
    };

    return opps.map((o) => ({
      id: o.id,
      title: o.title,
      type: o.type,
      status: o.status,
      company: { id: o.companyId, name: companyById.get(o.companyId)?.name ?? '' },
      focusDomain: o.focusDomainId ? ref(o.focusDomainId) : null,
      skills: o.skillIds.map(ref).filter((c): c is CategoryRefDto => c !== null),
      location: o.location,
      isRemote: o.isRemote,
      deadline: o.deadline.toISOString(),
      isOpen: isOpenForApplications(o, now),
      publishedAt: o.publishedAt?.toISOString() ?? null,
    }));
  }

  async detail(o: Opportunity): Promise<OpportunityResponseDto> {
    const [summary] = await this.summaries([o]);
    return {
      ...summary,
      description: o.description,
      closedAt: o.closedAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
  }
}
