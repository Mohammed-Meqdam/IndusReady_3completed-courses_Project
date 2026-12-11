import { Inject, Injectable } from '@nestjs/common';
import { PaginatedResult } from '@common/dto';
import { AppError } from '@common/errors';
import { assertTransition } from '@common/utils/transition.util';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { UsersService } from '@modules/users/users.service';
import {
  OpportunityStatus,
  REPORT_TRANSITIONS,
  ReportStatus,
  ReportTargetType,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthUser, SortOption } from '@shared/interfaces';
import {
  AdminReportResponseDto,
  type AdminSettableReportStatus,
  CreateReportDto,
  FINAL_REPORT_STATUSES,
  ReportResponseDto,
  ReportTargetSummaryDto,
} from './dto/report.dto';
import { Report } from './entities/report.entity';
import { REPORTS_REPOSITORY, type ReportsRepository } from './repositories/reports.repository';

/** Reports still waiting for a decision. */
export const PENDING_REPORT_STATUSES: readonly ReportStatus[] = [
  ReportStatus.OPEN,
  ReportStatus.UNDER_REVIEW,
];

@Injectable()
export class ReportsService {
  constructor(
    @Inject(REPORTS_REPOSITORY) private readonly reports: ReportsRepository,
    private readonly opportunities: OpportunitiesService,
    private readonly users: UsersService,
    private readonly events: DomainEventsPublisher,
  ) {}

  // --- Reporter -----------------------------------------------------------------------------

  /**
   * Report a published listing or another user. One pending report per reporter and
   * target: a second one is a 409 (the admin already has it in the queue).
   */
  async create(user: AuthUser, dto: CreateReportDto): Promise<ReportResponseDto> {
    await this.assertReportable(user, dto.targetType, dto.targetId);
    const duplicate = await this.reports.count({
      reporterUserId: user.id,
      targetType: dto.targetType,
      targetId: dto.targetId,
      statuses: PENDING_REPORT_STATUSES,
    });
    if (duplicate > 0) {
      throw new AppError('CONFLICT', 'You already have an open report about this');
    }
    const report = await this.reports.create({
      reporterUserId: user.id,
      targetType: dto.targetType,
      targetId: dto.targetId,
      reason: dto.reason,
      status: ReportStatus.OPEN,
      handledByUserId: null,
      resolutionNote: null,
      resolvedAt: null,
    });
    await this.events.publish(
      DomainEvent.REPORT_CREATED,
      { reportId: report.id, targetType: report.targetType, targetId: report.targetId },
      { actorId: user.id },
    );
    return ReportResponseDto.from(report);
  }

  async listMine(
    user: AuthUser,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<ReportResponseDto>> {
    const result = await this.reports.findPage(
      { reporterUserId: user.id },
      { page, limit, sort: { field: 'createdAt', direction: 'desc' } },
    );
    return PaginatedResult.of(
      result.items.map((r) => ReportResponseDto.from(r)),
      result.total,
      page,
      limit,
    );
  }

  // --- Admin --------------------------------------------------------------------------------

  async adminList(
    filter: { status?: ReportStatus; targetType?: ReportTargetType },
    page: number,
    limit: number,
    sort: SortOption<Report>,
  ): Promise<PaginatedResult<AdminReportResponseDto>> {
    const result = await this.reports.findPage(
      { targetType: filter.targetType, statuses: filter.status && [filter.status] },
      { page, limit, sort },
    );
    const items = await Promise.all(result.items.map((r) => this.toAdminDto(r)));
    return PaginatedResult.of(items, result.total, page, limit);
  }

  async adminGet(id: string): Promise<AdminReportResponseDto> {
    return this.toAdminDto(await this.require(id));
  }

  /**
   * OPEN -> UNDER_REVIEW -> RESOLVED | REJECTED. A final decision needs a note (shown to the
   * reporter) and emits report.resolved, which notifies the reporter. Every move emits report.status_changed, which the audit log records (BR-06).
   * Acting on the target (taking a listing down, suspending a user) is a separate admin action.
   */
  async changeStatus(
    admin: AuthUser,
    id: string,
    status: AdminSettableReportStatus,
    note: string | undefined,
  ): Promise<AdminReportResponseDto> {
    const report = await this.require(id);
    assertTransition(REPORT_TRANSITIONS, report.status, status, Role.ADMIN, 'Report');
    const final = FINAL_REPORT_STATUSES.includes(status);
    if (final && !note) {
      // The DTO already enforces this; kept so the rule holds for any caller of the service.
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'note', message: 'note is required for a decision' },
      ]);
    }
    const updated = await this.reports.update(id, {
      status,
      handledByUserId: admin.id,
      ...(final && { resolutionNote: note, resolvedAt: new Date() }),
    });
    await this.events.publish(
      DomainEvent.REPORT_STATUS_CHANGED,
      { reportId: id, from: report.status, to: status, note: note ?? null },
      { actorId: admin.id },
    );
    if (final) {
      await this.events.publish(
        DomainEvent.REPORT_RESOLVED,
        { reportId: id, status, reporterUserId: report.reporterUserId, note: note! },
        { actorId: admin.id },
      );
    }
    return this.toAdminDto(updated!);
  }

  /** Dashboard: reports waiting for an admin. */
  countPending(): Promise<number> {
    return this.reports.count({ statuses: PENDING_REPORT_STATUSES });
  }

  // --- Helpers ------------------------------------------------------------------------------

  private async require(id: string): Promise<Report> {
    const report = await this.reports.findById(id);
    if (!report) throw AppError.notFound('Report');
    return report;
  }

  /** Only things the reporter can see may be reported: published listings and existing users. */
  private async assertReportable(
    user: AuthUser,
    type: ReportTargetType,
    targetId: string,
  ): Promise<void> {
    if (type === ReportTargetType.OPPORTUNITY) {
      const opp = await this.opportunities.findById(targetId);
      if (opp?.status !== OpportunityStatus.PUBLISHED) throw AppError.notFound('Opportunity');
      return;
    }
    if (targetId === user.id) {
      throw new AppError('BUSINESS_RULE_VIOLATION', 'You cannot report yourself');
    }
    if (!(await this.users.findById(targetId))) throw AppError.notFound('User');
  }

  private async toAdminDto(r: Report): Promise<AdminReportResponseDto> {
    return AdminReportResponseDto.forAdmin(r, await this.targetSummary(r));
  }

  private async targetSummary(r: Report): Promise<ReportTargetSummaryDto> {
    const base = { type: r.targetType, id: r.targetId };
    if (r.targetType === ReportTargetType.OPPORTUNITY) {
      const opp = await this.opportunities.findById(r.targetId);
      return { ...base, label: opp?.title ?? null, status: opp?.status ?? null };
    }
    const target = await this.users.findById(r.targetId);
    return { ...base, label: target?.email ?? null, status: target?.status ?? null };
  }
}
