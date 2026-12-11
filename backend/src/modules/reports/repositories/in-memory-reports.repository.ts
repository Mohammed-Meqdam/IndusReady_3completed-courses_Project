import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { Report } from '../entities/report.entity';
import { ReportFilter, ReportsRepository } from './reports.repository';

const matches = (r: Report, f: ReportFilter) =>
  (!f.reporterUserId || r.reporterUserId === f.reporterUserId) &&
  (!f.targetType || r.targetType === f.targetType) &&
  (!f.targetId || r.targetId === f.targetId) &&
  (!f.statuses || f.statuses.includes(r.status));

@Injectable()
export class InMemoryReportsRepository implements ReportsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Report>(Tables.REPORTS);
  }

  create(input: CreateInput<Report>): Promise<Report> {
    return Promise.resolve(this.table.insert(input));
  }

  findById(id: string): Promise<Report | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findPage(filter: ReportFilter, page: PageRequest<Report>): Promise<PageResult<Report>> {
    return Promise.resolve(this.table.findPage((r) => matches(r, filter), page));
  }

  count(filter: ReportFilter): Promise<number> {
    return Promise.resolve(this.table.count((r) => matches(r, filter)));
  }

  update(id: string, patch: UpdateInput<Report>): Promise<Report | null> {
    return Promise.resolve(this.table.update(id, patch));
  }
}
