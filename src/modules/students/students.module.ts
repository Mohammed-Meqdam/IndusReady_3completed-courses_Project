import { Module } from '@nestjs/common';
import { InMemoryStudentProfilesRepository } from './repositories/in-memory-student-profiles.repository';
import { STUDENT_PROFILES_REPOSITORY } from './repositories/student-profiles.repository';
import { StudentsService } from './students.service';

@Module({
  providers: [
    StudentsService,
    { provide: STUDENT_PROFILES_REPOSITORY, useClass: InMemoryStudentProfilesRepository },
  ],
  exports: [StudentsService],
})
export class StudentsModule {}
