import { Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { assertTransition } from '@common/utils/transition.util';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { ApplicationsService } from '@modules/applications/applications.service';
import { CompaniesService } from '@modules/companies/companies.service';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { ReportsService } from '@modules/reports/reports.service';
import { UserResponseDto } from '@modules/users/dto/user-response.dto';
import { User } from '@modules/users/entities/user.entity';
import { UsersService } from '@modules/users/users.service';
import {
  ACCOUNT_STATUS_TRANSITIONS,
  AccountStatus,
  CompanyVerificationStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser, SortOption } from '@shared/interfaces';
import { UserFilter } from '@modules/users/repositories/users.repository';
import { DashboardDto } from './dto/admin.dto';

/** Platform overview and account management. Uses other modules only through their services. */
@Injectable()
export class AdminService {
  constructor(
    private readonly users: UsersService,
    private readonly companies: CompaniesService,
    private readonly opportunities: OpportunitiesService,
    private readonly applications: ApplicationsService,
    private readonly reports: ReportsService,
    private readonly events: DomainEventsPublisher,
  ) {}

  async dashboard(): Promise<DashboardDto> {
    const [students, companies, pending, open, byStatus, pendingReports] = await Promise.all([
      this.users.count({ role: Role.STUDENT }),
      this.companies.count(),
      this.companies.count(CompanyVerificationStatus.PENDING),
      this.opportunities.countOpen(),
      this.applications.countByStatus(),
      this.reports.countPending(),
    ]);
    return {
      students,
      companies: { total: companies, pendingVerification: pending },
      openOpportunities: open,
      applications: {
        total: Object.values(byStatus).reduce((sum, n) => sum + n, 0),
        byStatus,
      },
      pendingReports,
    };
  }

  async listUsers(
    filter: UserFilter,
    page: number,
    limit: number,
    sort: SortOption<User>,
  ): Promise<PaginatedResult<UserResponseDto>> {
    const result = await this.users.findPage(filter, { page, limit, sort });
    return PaginatedResult.of(
      result.items.map((u) => UserResponseDto.from(u)),
      result.total,
      page,
      limit,
    );
  }

  async getUser(id: string): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.users.getById(id));
  }

  /**
   * BR-08: a suspended user is blocked on their next request (guards reload the account)
   * and their refresh tokens are revoked by the auth module's listener. Admins cannot be
   * suspended here, so the platform can never lose its last admin by accident.
   */
  async suspend(admin: AuthUser, id: string, reason: string): Promise<UserResponseDto> {
    const user = await this.users.getById(id);
    if (user.role === Role.ADMIN) {
      throw new AppError('BUSINESS_RULE_VIOLATION', 'Admin accounts cannot be suspended');
    }
    assertTransition(
      ACCOUNT_STATUS_TRANSITIONS,
      user.status,
      AccountStatus.SUSPENDED,
      Role.ADMIN,
      'Account',
    );
    const updated = await this.users.setStatus(id, AccountStatus.SUSPENDED);
    await this.events.publish(
      DomainEvent.USER_SUSPENDED,
      { userId: id, reason },
      { actorId: admin.id },
    );
    return UserResponseDto.from(updated);
  }

  async restore(admin: AuthUser, id: string): Promise<UserResponseDto> {
    const user = await this.users.getById(id);
    assertTransition(
      ACCOUNT_STATUS_TRANSITIONS,
      user.status,
      AccountStatus.ACTIVE,
      Role.ADMIN,
      'Account',
    );
    const updated = await this.users.setStatus(id, AccountStatus.ACTIVE);
    await this.events.publish(DomainEvent.USER_RESTORED, { userId: id }, { actorId: admin.id });
    return UserResponseDto.from(updated);
  }
}
