import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AUTH_RATE_LIMIT_KEY } from './common/decorators/auth-rate-limit.decorator';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RolesGuard } from './common/guards/roles.guard';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';
import configuration, { AppConfig } from './config/configuration';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './infrastructure/database/database.module';
import { EventsModule } from './infrastructure/events/events.module';
import { buildLoggerParams } from './infrastructure/logger/logger.config';
import { MailModule } from './infrastructure/mail/mail.module';
import { SecurityModule } from './infrastructure/security/security.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { AccountActiveGuard } from './modules/auth/guards/account-active.guard';
import { CategoriesModule } from './modules/categories/categories.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OpportunitiesModule } from './modules/opportunities/opportunities.module';
import { RecommendationsModule } from './modules/recommendations/recommendations.module';
import { ReportsModule } from './modules/reports/reports.module';
import { StudentsModule } from './modules/students/students.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    // --- Configuration & cross-cutting infrastructure (global modules) ---
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        buildLoggerParams(config.get('app', { infer: true })),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => {
        const t = config.get('throttle', { infer: true });
        const reflector = new Reflector();
        return {
          throttlers: [
            { name: 'default', ttl: t.ttlMs, limit: t.limit },
            // Stricter limit, applied only to routes marked @AuthRateLimit() (login, register, refresh).
            {
              name: 'auth',
              ttl: t.authTtlMs,
              limit: t.authLimit,
              skipIf: (ctx) =>
                !reflector.getAllAndOverride<boolean>(AUTH_RATE_LIMIT_KEY, [
                  ctx.getHandler(),
                  ctx.getClass(),
                ]),
            },
          ],
        };
      },
    }),
    EventsModule,
    DatabaseModule,
    SecurityModule,
    StorageModule,
    MailModule,

    // --- Feature modules ---
    HealthModule,
    AuthModule,
    CategoriesModule,
    StudentsModule,
    CompaniesModule,
    DocumentsModule,
    OpportunitiesModule,
    ApplicationsModule,
    NotificationsModule,
    RecommendationsModule,
    ReportsModule,
    AuditModule,
    AdminModule,
  ],
  providers: [
    // Global guards run in THIS order (secure by default; opt out with @Public()):
    // 1. rate limit  2. valid access token  3. account exists & not suspended (BR-08)  4. role (BR-01)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useExisting: AccountActiveGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Every error -> standard error envelope.
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Every success -> { success: true, data, meta? }.
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
  ],
})
export class AppModule {}
