import { CreateInput } from '@shared/interfaces';
import { RefreshSession } from '../entities/refresh-session.entity';

export const REFRESH_SESSIONS_REPOSITORY = Symbol('REFRESH_SESSIONS_REPOSITORY');

export interface RefreshSessionsRepository {
  create(input: CreateInput<RefreshSession>): Promise<RefreshSession>;
  findById(id: string): Promise<RefreshSession | null>;
  revoke(id: string, replacedById: string | null): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
  /** Logs a user out everywhere (e.g. when an admin suspends the account). */
  revokeAllForUser(userId: string): Promise<void>;
}
