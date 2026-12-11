import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { StudentProfile } from '../entities/student-profile.entity';
import { StudentProfilesRepository } from './student-profiles.repository';

@Injectable()
export class InMemoryStudentProfilesRepository implements StudentProfilesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<StudentProfile>(Tables.STUDENT_PROFILES);
  }

  findById(id: string): Promise<StudentProfile | null> {
    return Promise.resolve(this.table.findById(id));
  }

  findByUserId(userId: string): Promise<StudentProfile | null> {
    return Promise.resolve(this.table.findOne((p) => p.userId === userId));
  }

  async create(input: CreateInput<StudentProfile>): Promise<StudentProfile> {
    if (await this.findByUserId(input.userId)) {
      throw new AppError('CONFLICT', 'This user already has a student profile');
    }
    return this.table.insert(input);
  }

  update(id: string, patch: UpdateInput<StudentProfile>): Promise<StudentProfile | null> {
    return Promise.resolve(this.table.update(id, patch));
  }
}
