import { CreateInput, UpdateInput } from '@shared/interfaces';
import { StudentProfile } from '../entities/student-profile.entity';

export const STUDENT_PROFILES_REPOSITORY = Symbol('STUDENT_PROFILES_REPOSITORY');

/** The student profile aggregate: the profile row and its skill links. */
export interface StudentProfilesRepository {
  findById(id: string): Promise<StudentProfile | null>;
  findByUserId(userId: string): Promise<StudentProfile | null>;
  findByUserIds(userIds: string[]): Promise<StudentProfile[]>;
  /** One profile per user (mirrors a unique constraint on user_id). */
  create(input: CreateInput<StudentProfile>): Promise<StudentProfile>;
  update(id: string, patch: UpdateInput<StudentProfile>): Promise<StudentProfile | null>;

  listSkillIds(studentUserId: string): Promise<string[]>;
  /** Replaces the whole skill set (one transaction in the Prisma version). */
  replaceSkills(studentUserId: string, skillIds: string[]): Promise<void>;
}
