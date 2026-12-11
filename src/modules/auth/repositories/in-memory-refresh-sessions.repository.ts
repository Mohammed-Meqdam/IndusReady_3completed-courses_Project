import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput } from '@shared/interfaces';
import { RefreshSession } from '../entities/refresh-session.entity';
import { RefreshSessionsRepository } from './refresh-sessions.repository';

@Injectable()
export class InMemoryRefreshSessionsRepository implements RefreshSessionsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<RefreshSession>(Tables.REFRESH_SESSIONS);
  }

  create(input: CreateInput<RefreshSession>): Promise<RefreshSession> {
    return Promise.resolve(this.table.insert(input));
  }

  findById(id: string): Promise<RefreshSession | null> {
    return Promise.resolve(this.table.findById(id));
  }

  revoke(id: string, replacedById: string | null): Promise<void> {
    this.table.update(id, { revokedAt: new Date(), replacedById });
    return Promise.resolve();
  }

  revokeFamily(familyId: string): Promise<void> {
    this.revokeWhere((s) => s.familyId === familyId);
    return Promise.resolve();
  }

  revokeAllForUser(userId: string): Promise<void> {
    this.revokeWhere((s) => s.userId === userId);
    return Promise.resolve();
  }

  private revokeWhere(predicate: (s: RefreshSession) => boolean): void {
    const now = new Date();
    for (const s of this.table.findMany((s) => predicate(s) && s.revokedAt === null)) {
      this.table.update(s.id, { revokedAt: now });
    }
  }
}
