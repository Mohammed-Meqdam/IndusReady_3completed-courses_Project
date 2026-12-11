import { Module } from '@nestjs/common';
import { CategoriesModule } from '@modules/categories/categories.module';
import { CompaniesModule } from '@modules/companies/companies.module';
import { AdminOpportunitiesController } from './admin-opportunities.controller';
import { CompanyOpportunitiesController } from './company-opportunities.controller';
import { OpportunitiesController } from './opportunities.controller';
import { OpportunitiesService } from './opportunities.service';
import { OpportunityPresenter } from './opportunity.presenter';
import { InMemoryOpportunitiesRepository } from './repositories/in-memory-opportunities.repository';
import { InMemorySavedOpportunitiesRepository } from './repositories/in-memory-saved-opportunities.repository';
import { OPPORTUNITIES_REPOSITORY } from './repositories/opportunities.repository';
import { SAVED_OPPORTUNITIES_REPOSITORY } from './repositories/saved-opportunities.repository';
import { InMemoryOpportunitySearch } from './search/in-memory-opportunity-search';
import { OPPORTUNITY_SEARCH } from './search/opportunity-search';
import { SavedOpportunitiesController } from './saved-opportunities.controller';
import { SavedOpportunitiesService } from './saved-opportunities.service';

@Module({
  imports: [CategoriesModule, CompaniesModule],
  controllers: [
    OpportunitiesController,
    CompanyOpportunitiesController,
    SavedOpportunitiesController,
    AdminOpportunitiesController,
  ],
  providers: [
    OpportunitiesService,
    SavedOpportunitiesService,
    OpportunityPresenter,
    { provide: OPPORTUNITIES_REPOSITORY, useClass: InMemoryOpportunitiesRepository },
    { provide: SAVED_OPPORTUNITIES_REPOSITORY, useClass: InMemorySavedOpportunitiesRepository },
    { provide: OPPORTUNITY_SEARCH, useClass: InMemoryOpportunitySearch },
  ],
  exports: [OpportunitiesService],
})
export class OpportunitiesModule {}
