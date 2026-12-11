import { CreateInput, UpdateInput } from '@shared/interfaces';
import { StudentProfile } from '../entities/student-profile.entity';

export const STUDENT_PROFILES_REPOSITORY = Symbol('STUDENT_PROFILES_REPOSITORY');

export interface StudentProfilesRepository {
  findById(id: string): Promise<StudentProfile | null>;
  findByUserId(userId: string): Promise<StudentProfile | null>;
  /** One profile per user (mirrors a unique constraint on user_id). */
  create(input: CreateInput<StudentProfile>): Promise<StudentProfile>;
  update(id: string, patch: UpdateInput<StudentProfile>): Promise<StudentProfile | null>;
}
