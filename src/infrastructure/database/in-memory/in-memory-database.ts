import { Injectable } from '@nestjs/common';
import { BaseEntity } from '@shared/interfaces';
import { InMemoryTable } from './in-memory-table';

/**
 * Table names of the in-memory store. They mirror the entities in
 * docs/db-requirements.md; the real names are decided by the database teammate.
 */
export const Tables = {
  USERS: 'users',
  STUDENT_PROFILES: 'student_profiles',
  COMPANIES: 'companies',
  COMPANY_MEMBERS: 'company_members',
  OPPORTUNITIES: 'opportunities',
  APPLICATIONS: 'applications',
  APPLICATION_STATUS_CHANGES: 'application_status_changes',
  SAVED_OPPORTUNITIES: 'saved_opportunities',
  DOCUMENTS: 'documents',
  ACHIEVEMENTS: 'achievements',
  SKILLS: 'skills',
  STUDENT_SKILLS: 'student_skills',
  CATEGORIES: 'categories',
  NOTIFICATIONS: 'notifications',
  REPORTS: 'reports',
  AUDIT_LOGS: 'audit_logs',
  REFRESH_SESSIONS: 'refresh_sessions',
} as const;
export type TableName = (typeof Tables)[keyof typeof Tables];

/**
 * Process-wide in-memory store (used while DATA_SOURCE=memory). Data is lost on
 * restart and is per-process, so it is for development, demos and tests only;
 * Phase 8 replaces it with the real database through Prisma repositories.
 */
@Injectable()
export class InMemoryDatabase {
  private readonly tables = new Map<TableName, InMemoryTable<BaseEntity>>();

  table<T extends BaseEntity>(name: TableName): InMemoryTable<T> {
    let table = this.tables.get(name);
    if (!table) {
      table = new InMemoryTable<BaseEntity>();
      this.tables.set(name, table);
    }
    // Each table holds a single entity type; the caller names which one.
    return table as unknown as InMemoryTable<T>;
  }

  /** Empties every table (used by tests and by re-seeding). */
  reset(): void {
    for (const table of this.tables.values()) table.clear();
  }
}
