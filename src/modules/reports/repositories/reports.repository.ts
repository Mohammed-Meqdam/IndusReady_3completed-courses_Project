import { ReportStatus, ReportTargetType } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Report } from '../entities/report.entity';

export const REPORTS_REPOSITORY = Symbol('REPORTS_REPOSITORY');

export interface ReportFilter {
  reporterUserId?: string;
  targetType?: ReportTargetType;
  targetId?: string;
  /** Any of these statuses. */
  statuses?: readonly ReportStatus[];
}

export interface ReportsRepository {
  create(input: CreateInput<Report>): Promise<Report>;
  findById(id: string): Promise<Report | null>;
  findPage(filter: ReportFilter, page: PageRequest<Report>): Promise<PageResult<Report>>;
  count(filter: ReportFilter): Promise<number>;
  update(id: string, patch: UpdateInput<Report>): Promise<Report | null>;
}
