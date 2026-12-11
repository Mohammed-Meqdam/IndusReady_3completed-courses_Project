import { Module } from '@nestjs/common';
import { OpportunitiesModule } from '@modules/opportunities/opportunities.module';
import { UsersModule } from '@modules/users/users.module';
import { AdminReportsController } from './admin-reports.controller';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { InMemoryReportsRepository } from './repositories/in-memory-reports.repository';
import { REPORTS_REPOSITORY } from './repositories/reports.repository';

@Module({
  imports: [OpportunitiesModule, UsersModule],
  controllers: [ReportsController, AdminReportsController],
  providers: [ReportsService, { provide: REPORTS_REPOSITORY, useClass: InMemoryReportsRepository }],
  exports: [ReportsService],
})
export class ReportsModule {}
