import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Document } from '../entities/document.entity';

export const DOCUMENTS_REPOSITORY = Symbol('DOCUMENTS_REPOSITORY');

export interface DocumentsRepository {
  findById(id: string): Promise<Document | null>;
  /** Newest first. */
  listByStudent(studentUserId: string): Promise<Document[]>;
  countByStudent(studentUserId: string): Promise<number>;
  create(input: CreateInput<Document>): Promise<Document>;
  update(id: string, patch: UpdateInput<Document>): Promise<Document | null>;
  delete(id: string): Promise<void>;
}
