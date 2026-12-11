import { Module } from '@nestjs/common';
import { InMemoryUsersRepository } from './repositories/in-memory-users.repository';
import { USERS_REPOSITORY } from './repositories/users.repository';
import { UsersService } from './users.service';

@Module({
  providers: [
    UsersService,
    // Phase 8: choose InMemory* or Prisma* here based on DATA_SOURCE.
    { provide: USERS_REPOSITORY, useClass: InMemoryUsersRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
