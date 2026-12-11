import { Module } from '@nestjs/common';
import { CategoriesModule } from '@modules/categories/categories.module';
import { AdminCompaniesController } from './admin-companies.controller';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { COMPANIES_REPOSITORY } from './repositories/companies.repository';
import { InMemoryCompaniesRepository } from './repositories/in-memory-companies.repository';

@Module({
  imports: [CategoriesModule],
  controllers: [CompaniesController, AdminCompaniesController],
  providers: [
    CompaniesService,
    { provide: COMPANIES_REPOSITORY, useClass: InMemoryCompaniesRepository },
  ],
  exports: [CompaniesService],
})
export class CompaniesModule {}
