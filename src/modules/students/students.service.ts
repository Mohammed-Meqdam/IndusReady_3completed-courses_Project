import { Inject, Injectable } from '@nestjs/common';
import { StudentProfile } from './entities/student-profile.entity';
import {
  STUDENT_PROFILES_REPOSITORY,
  type StudentProfilesRepository,
} from './repositories/student-profiles.repository';

export interface CreateStudentProfileInput {
  userId: string;
  firstName: string;
  lastName: string;
}

/** Student profiles. Profile editing, skills, documents and visibility arrive in Phase 4. */
@Injectable()
export class StudentsService {
  constructor(
    @Inject(STUDENT_PROFILES_REPOSITORY) private readonly profiles: StudentProfilesRepository,
  ) {}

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
      focusDomain: null,
      location: null,
      graduationYear: null,
      institutionId: null,
    });
  }

  findByUserId(userId: string): Promise<StudentProfile | null> {
    return this.profiles.findByUserId(userId);
  }
}
