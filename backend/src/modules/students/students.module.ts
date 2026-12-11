import { Module } from '@nestjs/common';
import { CategoriesModule } from '@modules/categories/categories.module';
import { CompaniesModule } from '@modules/companies/companies.module';
import { ACHIEVEMENTS_REPOSITORY } from './repositories/achievements.repository';
import { InMemoryAchievementsRepository } from './repositories/in-memory-achievements.repository';
import { InMemoryStudentProfilesRepository } from './repositories/in-memory-student-profiles.repository';
import { STUDENT_PROFILES_REPOSITORY } from './repositories/student-profiles.repository';
import { StudentAccessService } from './student-access.service';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  imports: [CategoriesModule, CompaniesModule],
  controllers: [StudentsController],
  providers: [
    StudentsService,
    StudentAccessService,
    { provide: STUDENT_PROFILES_REPOSITORY, useClass: InMemoryStudentProfilesRepository },
    { provide: ACHIEVEMENTS_REPOSITORY, useClass: InMemoryAchievementsRepository },
  ],
  exports: [StudentsService, StudentAccessService],
})
export class StudentsModule {}
