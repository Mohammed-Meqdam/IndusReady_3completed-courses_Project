import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Company } from '../entities/company.entity';
import { CompaniesRepository } from './companies.repository';

@Injectable()
export class InMemoryCompaniesRepository implements CompaniesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Company>(Tables.COMPANIES);
  }

  findById(id: string): Promise<Company | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findByOwnerUserId(ownerUserId: string): Promise<Company | null> {
    return Promise.resolve(this.table.findOne((c) => c.ownerUserId === ownerUserId));
  }

  async create(input: CreateInput<Company>): Promise<Company> {
    if (await this.findByOwnerUserId(input.ownerUserId)) {
      throw new AppError('CONFLICT', 'This account already manages a company');
    }
    return this.table.insert(input);
  }

  update(id: string, patch: UpdateInput<Company>): Promise<Company | null> {
    return Promise.resolve(this.table.update(id, patch));
  }
}
