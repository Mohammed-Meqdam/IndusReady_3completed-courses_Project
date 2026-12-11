import { CreateInput, UpdateInput } from '@shared/interfaces';
import { Achievement } from '../entities/achievement.entity';

export const ACHIEVEMENTS_REPOSITORY = Symbol('ACHIEVEMENTS_REPOSITORY');

export interface AchievementsRepository {
  findById(id: string): Promise<Achievement | null>;
  /** Newest first (by achievedOn). */
  listByStudent(studentUserId: string): Promise<Achievement[]>;
  countByStudent(studentUserId: string): Promise<number>;
  create(input: CreateInput<Achievement>): Promise<Achievement>;
  update(id: string, patch: UpdateInput<Achievement>): Promise<Achievement | null>;
  delete(id: string): Promise<void>;
}
