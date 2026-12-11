import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { PageRequest, PageResult } from '@shared/interfaces';
import { SavedOpportunity } from '../entities/saved-opportunity.entity';
import { SavedOpportunitiesRepository } from './saved-opportunities.repository';

@Injectable()
export class InMemorySavedOpportunitiesRepository implements SavedOpportunitiesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<SavedOpportunity>(Tables.SAVED_OPPORTUNITIES);
  }

  find(studentUserId: string, opportunityId: string): Promise<SavedOpportunity | null> {
    return Promise.resolve(
      this.table.findOne(
        (s) => s.studentUserId === studentUserId && s.opportunityId === opportunityId,
      ),
    );
  }

  /** Newest first; saves in the same millisecond keep their save order (reverse insertion). */
  findPageByStudent(
    studentUserId: string,
    { page, limit }: PageRequest<SavedOpportunity>,
  ): Promise<PageResult<SavedOpportunity>> {
    const rows = this.table
      .findMany((s) => s.studentUserId === studentUserId)
      .reverse()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (page - 1) * limit;
    return Promise.resolve({
      items: rows.slice(start, start + limit),
      total: rows.length,
      page,
      limit,
    });
  }

  countByStudent(studentUserId: string): Promise<number> {
    return Promise.resolve(this.table.count((s) => s.studentUserId === studentUserId));
  }

  async add(studentUserId: string, opportunityId: string): Promise<SavedOpportunity> {
    // A unique (student, opportunity) index does this in the database.
    return (
      (await this.find(studentUserId, opportunityId)) ??
      this.table.insert({ studentUserId, opportunityId })
    );
  }

  remove(studentUserId: string, opportunityId: string): Promise<void> {
    this.table
      .findMany((s) => s.studentUserId === studentUserId && s.opportunityId === opportunityId)
      .forEach((s) => this.table.delete(s.id));
    return Promise.resolve();
  }

  removeAllForOpportunity(opportunityId: string): Promise<void> {
    this.table
      .findMany((s) => s.opportunityId === opportunityId)
      .forEach((s) => this.table.delete(s.id));
    return Promise.resolve();
  }
}
