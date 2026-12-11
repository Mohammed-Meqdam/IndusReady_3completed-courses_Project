import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { User } from '../entities/user.entity';
import { UsersRepository } from './users.repository';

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
