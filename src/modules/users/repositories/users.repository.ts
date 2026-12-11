import { CreateInput, UpdateInput } from '@shared/interfaces';
import { User } from '../entities/user.entity';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

/**
 * Persistence port for user accounts. In-memory now, Prisma in Phase 8.
 * Emails are compared case-insensitively; callers pass them already normalised.
 */
export interface UsersRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Throws EMAIL_ALREADY_REGISTERED if the email exists (mirrors the DB unique constraint). */
  create(input: CreateInput<User>): Promise<User>;
  update(id: string, patch: UpdateInput<User>): Promise<User | null>;
  delete(id: string): Promise<void>;
}
