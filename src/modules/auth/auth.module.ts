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
import { SessionListeners } from './listeners/session.listeners';

@Module({
  // Secrets are passed per call (access and refresh use different ones), so no global secret here.
  imports: [JwtModule.register({}), UsersModule, StudentsModule, CompaniesModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthTokensService,
    JwtAuthGuard,
    AccountActiveGuard,
    SessionListeners,
    { provide: REFRESH_SESSIONS_REPOSITORY, useClass: InMemoryRefreshSessionsRepository },
  ],
  // Guards are registered globally in AppModule. Suspension logs out everywhere via
  // SessionListeners (event), so no other module needs AuthTokensService.
  exports: [JwtAuthGuard, AccountActiveGuard, AuthTokensService],
})
export class AuthModule {}
