import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Company } from '../entities/company.entity';

export const COMPANIES_REPOSITORY = Symbol('COMPANIES_REPOSITORY');

export interface CompaniesRepository {
  findById(id: string): Promise<Company | null>;
  findByOwnerUserId(ownerUserId: string): Promise<Company | null>;
  /** One company per representative account (mirrors a unique constraint on owner_user_id). */
  create(input: CreateInput<Company>): Promise<Company>;
  update(id: string, patch: UpdateInput<Company>): Promise<Company | null>;
}
