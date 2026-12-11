import { Injectable } from '@nestjs/common';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Achievement } from '../entities/achievement.entity';
import { AchievementsRepository } from './achievements.repository';

@Injectable()
export class InMemoryAchievementsRepository implements AchievementsRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get table() {
    return this.db.table<Achievement>(Tables.ACHIEVEMENTS);
  }

  findById(id: string): Promise<Achievement | null> {
    return Promise.resolve(this.table.findById(id));
  }

  listByStudent(studentUserId: string): Promise<Achievement[]> {
    return Promise.resolve(
      this.table
        .findMany((a) => a.studentUserId === studentUserId)
        .sort((a, b) => b.achievedOn.localeCompare(a.achievedOn)),
    );
  }

  countByStudent(studentUserId: string): Promise<number> {
    return Promise.resolve(this.table.count((a) => a.studentUserId === studentUserId));
  }

  create(input: CreateInput<Achievement>): Promise<Achievement> {
    return Promise.resolve(this.table.insert(input));
  }

  update(id: string, patch: UpdateInput<Achievement>): Promise<Achievement | null> {
    return Promise.resolve(this.table.update(id, patch));
  }

  delete(id: string): Promise<void> {
    this.table.delete(id);
    return Promise.resolve();
  }
}
