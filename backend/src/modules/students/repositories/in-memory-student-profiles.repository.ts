import { Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { CreateInput, UpdateInput } from '@shared/interfaces';
import { StudentProfile } from '../entities/student-profile.entity';
import { StudentSkill } from '../entities/student-skill.entity';
import { StudentProfilesRepository } from './student-profiles.repository';

@Injectable()
export class InMemoryStudentProfilesRepository implements StudentProfilesRepository {
  constructor(private readonly db: InMemoryDatabase) {}

  private get profiles() {
    return this.db.table<StudentProfile>(Tables.STUDENT_PROFILES);
  }

  private get skills() {
    return this.db.table<StudentSkill>(Tables.STUDENT_SKILLS);
  }

  findById(id: string): Promise<StudentProfile | null> {
    return Promise.resolve(this.profiles.findById(id));
  }

  findByUserId(userId: string): Promise<StudentProfile | null> {
    return Promise.resolve(this.profiles.findOne((p) => p.userId === userId));
  }

  findByUserIds(userIds: string[]): Promise<StudentProfile[]> {
    const wanted = new Set(userIds);
    return Promise.resolve(this.profiles.findMany((p) => wanted.has(p.userId)));
  }

  async create(input: CreateInput<StudentProfile>): Promise<StudentProfile> {
    if (await this.findByUserId(input.userId)) {
      throw new AppError('CONFLICT', 'This user already has a student profile');
    }
    return this.profiles.insert(input);
  }

  update(id: string, patch: UpdateInput<StudentProfile>): Promise<StudentProfile | null> {
    return Promise.resolve(this.profiles.update(id, patch));
  }

  listSkillIds(studentUserId: string): Promise<string[]> {
    return Promise.resolve(
      this.skills
        .findMany((s) => s.studentUserId === studentUserId)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((s) => s.skillId),
    );
  }

  replaceSkills(studentUserId: string, skillIds: string[]): Promise<void> {
    for (const s of this.skills.findMany((s) => s.studentUserId === studentUserId)) {
      this.skills.delete(s.id);
    }
    for (const skillId of new Set(skillIds)) this.skills.insert({ studentUserId, skillId });
    return Promise.resolve();
  }
}
