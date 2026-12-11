import { Module } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { COMPANIES_REPOSITORY } from './repositories/companies.repository';
import { InMemoryCompaniesRepository } from './repositories/in-memory-companies.repository';

@Module({
  providers: [
    CompaniesService,
    { provide: COMPANIES_REPOSITORY, useClass: InMemoryCompaniesRepository },
  ],
  exports: [CompaniesService],
})
export class CompaniesModule {}
