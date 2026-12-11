import { Module } from '@nestjs/common';
import { CompaniesModule } from '@modules/companies/companies.module';
import { OpportunitiesModule } from '@modules/opportunities/opportunities.module';
import { ReportsModule } from '@modules/reports/reports.module';
import { UsersModule } from '@modules/users/users.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/** ApplicationsService comes from the global ApplicationsModule. */
@Module({
  imports: [UsersModule, CompaniesModule, OpportunitiesModule, ReportsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
