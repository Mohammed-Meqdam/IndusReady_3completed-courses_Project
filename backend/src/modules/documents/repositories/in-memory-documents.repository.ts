import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Document } from '../entities/document.entity';
import { DocumentsRepository } from './documents.repository';

@Injectable()
export class InMemoryDocumentsRepository implements DocumentsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Document>(Tables.DOCUMENTS);
  }

  findById(id: string): Promise<Document | null> {
    return Promise.resolve(this.table.findById(id));
  }

  listByStudent(studentUserId: string): Promise<Document[]> {
    return Promise.resolve(
      this.table
        .findMany((d) => d.studentUserId === studentUserId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    );
  }

  countByStudent(studentUserId: string): Promise<number> {
    return Promise.resolve(this.table.count((d) => d.studentUserId === studentUserId));
  }

  create(input: CreateInput<Document>): Promise<Document> {
    return Promise.resolve(this.table.insert(input));
  }

  update(id: string, patch: UpdateInput<Document>): Promise<Document | null> {
    return Promise.resolve(this.table.update(id, patch));
  }

  delete(id: string): Promise<void> {
    this.table.delete(id);
    return Promise.resolve();
  }
}
