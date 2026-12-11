import { AccountStatus, Role } from '@shared/constants';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { User } from '../entities/user.entity';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export interface UserFilter {
  /** Case-insensitive part of the email. */
  email?: string;
  role?: Role;
  status?: AccountStatus;
}

/**
 * Persistence port for user accounts. In-memory now, Prisma in Phase 8.
 * Emails are compared case-insensitively; callers pass them already normalised.
 */
export interface UsersRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findPage(filter: UserFilter, page: PageRequest<User>): Promise<PageResult<User>>;
  count(filter: UserFilter): Promise<number>;
  /** Throws EMAIL_ALREADY_REGISTERED if the email exists (mirrors the DB unique constraint). */
  create(input: CreateInput<User>): Promise<User>;
  update(id: string, patch: UpdateInput<User>): Promise<User | null>;
  delete(id: string): Promise<void>;
}
