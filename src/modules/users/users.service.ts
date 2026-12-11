import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { AccountStatus, Role } from '@shared/constants';
import { User } from './entities/user.entity';
import {
  USERS_REPOSITORY,
  UserFilter,
  type UsersRepository,
} from './repositories/users.repository';
import { PageRequest, PageResult } from '@shared/interfaces';

export interface CreateAccountInput {
  email: string;
  passwordHash: string;
  role: Role;
}

/**
 * Account core used by other modules (auth now, admin in Phase 7). Other
 * modules use this service, never the repository (module boundary rule).
 */
@Injectable()
export class UsersService {
  constructor(@Inject(USERS_REPOSITORY) private readonly users: UsersRepository) {}

  /** Emails are trimmed and lower-cased everywhere, so "Amina@X.test" == "amina@x.test". */
  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  findById(id: string): Promise<User | null> {
    return this.users.findById(id);
  }

  async getById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw AppError.notFound('User');
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findByEmail(UsersService.normalizeEmail(email));
  }

  findPage(filter: UserFilter, page: PageRequest<User>): Promise<PageResult<User>> {
    return this.users.findPage(filter, page);
  }

  count(filter: UserFilter): Promise<number> {
    return this.users.count(filter);
  }

  /** Active admins, e.g. to notify them of new reports. */
  async listActiveAdminIds(): Promise<string[]> {
    const page = await this.users.findPage(
      { role: Role.ADMIN, status: AccountStatus.ACTIVE },
      { page: 1, limit: 100 },
    );
    return page.items.map((u) => u.id);
  }

  async createAccount({ email, passwordHash, role }: CreateAccountInput): Promise<User> {
    // BR-09: admins exist only through seeding / internal tooling, never through this path.
    if (role === Role.ADMIN)
      throw new AppError('FORBIDDEN', 'Admin accounts cannot be created here');
    return this.users.create({
      email: UsersService.normalizeEmail(email),
      passwordHash,
      role,
      status: AccountStatus.ACTIVE,
      lastLoginAt: null,
    });
  }

  async recordLogin(id: string): Promise<void> {
    await this.users.update(id, { lastLoginAt: new Date() });
  }

  async setStatus(id: string, status: AccountStatus): Promise<User> {
    const user = await this.users.update(id, { status });
    if (!user) throw AppError.notFound('User');
    return user;
  }

  /** Compensation when a multi-step registration fails half-way (no transactions in memory). */
  async deleteAccount(id: string): Promise<void> {
    await this.users.delete(id);
  }
}
