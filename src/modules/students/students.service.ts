import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '@common/errors';
import { CategoriesService } from '@modules/categories/categories.service';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import { CategoryType, ProfileVisibility } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import {
  AchievementResponseDto,
  CreateAchievementDto,
  StudentProfileViewDto,
  UpdateAchievementDto,
} from './dto/achievement.dto';
import { StudentProfileResponseDto, UpdateStudentProfileDto } from './dto/student-profile.dto';
import { Achievement } from './entities/achievement.entity';
import { StudentProfile } from './entities/student-profile.entity';
import {
  ACHIEVEMENTS_REPOSITORY,
  type AchievementsRepository,
} from './repositories/achievements.repository';
import {
  STUDENT_PROFILES_REPOSITORY,
  type StudentProfilesRepository,
} from './repositories/student-profiles.repository';
import { StudentAccessService } from './student-access.service';

export interface CreateStudentProfileInput {
  userId: string;
  firstName: string;
  lastName: string;
}

/** Limits that keep a single account from filling the database. */
export const MAX_ACHIEVEMENTS = 50;

@Injectable()
export class StudentsService {
  constructor(
    @Inject(STUDENT_PROFILES_REPOSITORY) private readonly profiles: StudentProfilesRepository,
    @Inject(ACHIEVEMENTS_REPOSITORY) private readonly achievements: AchievementsRepository,
    private readonly categories: CategoriesService,
    private readonly access: StudentAccessService,
  ) {}

  // --- Used by other modules ---------------------------------------------------

  /** Called at registration. Profiles start PRIVATE (BR-07). */
  createProfile({
    userId,
    firstName,
    lastName,
  }: CreateStudentProfileInput): Promise<StudentProfile> {
    return this.profiles.create({
      userId,
      firstName,
      lastName,
      headline: null,
      bio: null,
      focusDomainId: null,
      location: null,
      graduationYear: null,
      linkedinUrl: null,
      portfolioUrl: null,
      profileVisibility: ProfileVisibility.PRIVATE,
      institutionId: null,
    });
  }

  findByUserId(userId: string): Promise<StudentProfile | null> {
    return this.profiles.findByUserId(userId);
  }

  /** Several profiles at once (applicant lists), without the access check: callers decide. */
  findByUserIds(userIds: string[]): Promise<StudentProfile[]> {
    return userIds.length
      ? this.profiles.findByUserIds([...new Set(userIds)])
      : Promise.resolve([]);
  }

  /** What recommendations match on: the student's focus domain and skills. */
  async getMatchingProfile(
    userId: string,
  ): Promise<{ focusDomainId: string | null; skillIds: string[] }> {
    const profile = await this.requireProfile(userId);
    return {
      focusDomainId: profile.focusDomainId,
      skillIds: await this.profiles.listSkillIds(userId),
    };
  }

  // --- The student's own profile ----------------------------------------------------

  async getMyProfile(userId: string): Promise<StudentProfileResponseDto> {
    return this.toResponse(await this.requireProfile(userId));
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateStudentProfileDto,
  ): Promise<StudentProfileResponseDto> {
    const profile = await this.requireProfile(userId);
    if (dto.focusDomainId) {
      await this.categories.requireActive(
        [dto.focusDomainId],
        CategoryType.FOCUS_DOMAIN,
        'focusDomainId',
      );
    }
    // Copy only the fields that were sent (undefined = keep, null = clear).
    const patch = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const updated = await this.profiles.update(profile.id, patch);
    return this.toResponse(updated!);
  }

  async setMySkills(userId: string, skillIds: string[]): Promise<StudentProfileResponseDto> {
    const profile = await this.requireProfile(userId);
    await this.categories.requireActive(skillIds, CategoryType.SKILL, 'skillIds');
    await this.profiles.replaceSkills(userId, skillIds);
    return this.toResponse(profile);
  }

  // --- Achievements --------------------------------------------------------------

  async listMyAchievements(userId: string): Promise<AchievementResponseDto[]> {
    return (await this.achievements.listByStudent(userId)).map((a) =>
      AchievementResponseDto.from(a),
    );
  }

  async addAchievement(userId: string, dto: CreateAchievementDto): Promise<AchievementResponseDto> {
    await this.requireProfile(userId);
    assertNotFuture(dto.achievedOn);
    if ((await this.achievements.countByStudent(userId)) >= MAX_ACHIEVEMENTS) {
      throw new AppError('BUSINESS_RULE_VIOLATION', `At most ${MAX_ACHIEVEMENTS} achievements`);
    }
    const created = await this.achievements.create({
      studentUserId: userId,
      title: dto.title,
      issuer: dto.issuer ?? null,
      description: dto.description ?? null,
      achievedOn: dto.achievedOn,
    });
    return AchievementResponseDto.from(created);
  }

  async updateAchievement(
    userId: string,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<AchievementResponseDto> {
    await this.requireOwnAchievement(userId, id);
    if (dto.achievedOn) assertNotFuture(dto.achievedOn);
    const patch = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    return AchievementResponseDto.from((await this.achievements.update(id, patch))!);
  }

  async deleteAchievement(userId: string, id: string): Promise<void> {
    await this.requireOwnAchievement(userId, id);
    await this.achievements.delete(id);
  }

  // --- Viewing another student (companies, admins) ---------------------------------

  /** BR-07. Not allowed and not found look the same (404), so IDs can't be probed. */
  async viewProfile(viewer: AuthUser, studentUserId: string): Promise<StudentProfileViewDto> {
    const profile = await this.profiles.findByUserId(studentUserId);
    if (!profile || !(await this.access.canViewProfile(viewer, studentUserId))) {
      throw AppError.notFound('Student');
    }
    return {
      profile: await this.toResponse(profile),
      achievements: (await this.achievements.listByStudent(studentUserId)).map((a) =>
        AchievementResponseDto.from(a),
      ),
    };
  }

  // --- Helpers ---------------------------------------------------------------------------

  private async requireProfile(userId: string): Promise<StudentProfile> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) throw AppError.notFound('Student profile');
    return profile;
  }

  /** BR-05-style ownership: someone else's achievement is reported as not found. */
  private async requireOwnAchievement(userId: string, id: string): Promise<Achievement> {
    const achievement = await this.achievements.findById(id);
    if (!achievement || achievement.studentUserId !== userId)
      throw AppError.notFound('Achievement');
    return achievement;
  }

  private async toResponse(p: StudentProfile): Promise<StudentProfileResponseDto> {
    const skillIds = await this.profiles.listSkillIds(p.userId);
    const refs = await this.categories.findByIds([
      ...skillIds,
      ...(p.focusDomainId ? [p.focusDomainId] : []),
    ]);
    const byId = new Map(refs.map((c) => [c.id, CategoryRefDto.from(c)]));
    return {
      userId: p.userId,
      firstName: p.firstName,
      lastName: p.lastName,
      headline: p.headline,
      bio: p.bio,
      focusDomain: (p.focusDomainId && byId.get(p.focusDomainId)) || null,
      location: p.location,
      graduationYear: p.graduationYear,
      linkedinUrl: p.linkedinUrl,
      portfolioUrl: p.portfolioUrl,
      profileVisibility: p.profileVisibility,
      skills: skillIds.map((id) => byId.get(id)).filter((c): c is CategoryRefDto => !!c),
      updatedAt: p.updatedAt.toISOString(),
    };
  }
}

function assertNotFuture(date: string): void {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new AppError('VALIDATION_FAILED', undefined, [
      { field: 'achievedOn', message: 'achievedOn is not a real date' },
    ]);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (date > today) {
    throw new AppError('VALIDATION_FAILED', undefined, [
      { field: 'achievedOn', message: 'achievedOn cannot be in the future' },
    ]);
  }
}
