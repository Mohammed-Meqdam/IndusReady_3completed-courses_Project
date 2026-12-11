import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, PageRequest, PageResult, UpdateInput } from '@shared/interfaces';
import { User } from '../entities/user.entity';
import { UserFilter, UsersRepository } from './users.repository';

const matches = (u: User, f: UserFilter) =>
  (!f.email || u.email.toLowerCase().includes(f.email.toLowerCase())) &&
  (!f.role || u.role === f.role) &&
  (!f.status || u.status === f.status);

@Injectable()
export class InMemoryUsersRepository implements UsersRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<User>(Tables.USERS);
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findByEmail(email: string): Promise<User | null> {
    const wanted = email.toLowerCase();
    return Promise.resolve(this.table.findOne((u) => u.email.toLowerCase() === wanted));
  }

  findPage(filter: UserFilter, page: PageRequest<User>): Promise<PageResult<User>> {
    return Promise.resolve(this.table.findPage((u) => matches(u, filter), page));
  }

  count(filter: UserFilter): Promise<number> {
    return Promise.resolve(this.table.count((u) => matches(u, filter)));
  }

  async create(input: CreateInput<User>): Promise<User> {
    // Same guarantee the database's unique index will give, including under races.
    if (await this.findByEmail(input.email)) throw new AppError('EMAIL_ALREADY_REGISTERED');
    return this.table.insert(input);
  }

  update(id: string, patch: UpdateInput<User>): Promise<User | null> {
    return Promise.resolve(this.table.update(id, patch));
  }

  delete(id: string): Promise<void> {
    this.table.delete(id);
    return Promise.resolve();
  }
}
