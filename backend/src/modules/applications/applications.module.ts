import { Global, Module } from '@nestjs/common';
import { CompaniesModule } from '@modules/companies/companies.module';
import { DocumentsModule } from '@modules/documents/documents.module';
import { DOCUMENT_USAGE_CHECKER } from '@modules/documents/policies/document-usage';
import { OpportunitiesModule } from '@modules/opportunities/opportunities.module';
import { APPLICATION_ACCESS_CHECKER } from '@modules/students/policies/student-access';
import { StudentsModule } from '@modules/students/students.module';
import { ApplicationsAccessChecker } from './application-access.checker';
import { ApplicationsService } from './applications.service';
import { CompanyApplicationsController } from './company-applications.controller';
import { APPLICATIONS_REPOSITORY } from './repositories/applications.repository';
import { InMemoryApplicationsRepository } from './repositories/in-memory-applications.repository';
import { StudentApplicationsController } from './student-applications.controller';

/**
 * Global only so StudentsModule and DocumentsModule can receive APPLICATION_ACCESS_CHECKER
 * and DOCUMENT_USAGE_CHECKER without importing this module (which imports both: a cycle otherwise).
 */
@Global()
@Module({
  imports: [StudentsModule, CompaniesModule, OpportunitiesModule, DocumentsModule],
  controllers: [StudentApplicationsController, CompanyApplicationsController],
  providers: [
    ApplicationsService,
    { provide: APPLICATIONS_REPOSITORY, useClass: InMemoryApplicationsRepository },
    ApplicationsAccessChecker,
    { provide: APPLICATION_ACCESS_CHECKER, useExisting: ApplicationsAccessChecker },
    { provide: DOCUMENT_USAGE_CHECKER, useExisting: ApplicationsAccessChecker },
  ],
  exports: [ApplicationsService, APPLICATION_ACCESS_CHECKER, DOCUMENT_USAGE_CHECKER],
})
export class ApplicationsModule {}
