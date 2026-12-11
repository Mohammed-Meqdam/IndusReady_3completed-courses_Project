import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CompaniesModule } from '@modules/companies/companies.module';
import { StudentsModule } from '@modules/students/students.module';
import { UsersModule } from '@modules/users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccountActiveGuard } from './guards/account-active.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { InMemoryRefreshSessionsRepository } from './repositories/in-memory-refresh-sessions.repository';
import { REFRESH_SESSIONS_REPOSITORY } from './repositories/refresh-sessions.repository';
import { AuthTokensService } from './tokens/auth-tokens.service';

@Module({
  // Secrets are passed per call (access and refresh use different ones), so no global secret here.
  imports: [JwtModule.register({}), UsersModule, StudentsModule, CompaniesModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthTokensService,
    JwtAuthGuard,
    AccountActiveGuard,
    { provide: REFRESH_SESSIONS_REPOSITORY, useClass: InMemoryRefreshSessionsRepository },
  ],
  // Guards are registered globally in AppModule; AuthTokensService is exported for
  // admin actions later (log out everywhere on suspension).
  exports: [JwtAuthGuard, AccountActiveGuard, AuthTokensService],
})
export class AuthModule {}
