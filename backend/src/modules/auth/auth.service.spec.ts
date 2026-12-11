import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { AppConfig } from '@config/configuration';
import { InMemoryDatabase, Tables } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { PasswordHasher } from '@infrastructure/security/password-hasher';
import { CompaniesService } from '@modules/companies/companies.service';
import { CompanyMember } from '@modules/companies/entities/company-member.entity';
import { Company } from '@modules/companies/entities/company.entity';
import { InMemoryCompaniesRepository } from '@modules/companies/repositories/in-memory-companies.repository';
import { CategoriesService } from '@modules/categories/categories.service';
import { InMemoryCategoriesRepository } from '@modules/categories/repositories/in-memory-categories.repository';
import { InMemoryAchievementsRepository } from '@modules/students/repositories/in-memory-achievements.repository';
import { InMemoryStudentProfilesRepository } from '@modules/students/repositories/in-memory-student-profiles.repository';
import { StudentAccessService } from '@modules/students/student-access.service';
import { StudentsService } from '@modules/students/students.service';
import { InMemoryUsersRepository } from '@modules/users/repositories/in-memory-users.repository';
import { UsersService } from '@modules/users/users.service';
import {
  AccountStatus,
  CompanyMemberRole,
  CompanyVerificationStatus,
  Role,
} from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { AuthService } from './auth.service';
import { InMemoryRefreshSessionsRepository } from './repositories/in-memory-refresh-sessions.repository';
import { AuthTokensService } from './tokens/auth-tokens.service';

/** Fast, deterministic stand-in for argon2 (argon2 itself is tested in its own spec). */
const fakeHasher: PasswordHasher = {
  hash: (plain) => Promise.resolve(`hash:${plain}`),
  verify: (hash, plain) => Promise.resolve(hash === `hash:${plain}`),
};

function setup() {
  const db = new InMemoryDatabase();
  const emitter = new EventEmitter2();
  const events = new DomainEventsPublisher(emitter);
  const jwtConfig: AppConfig['jwt'] = {
    accessSecret: 'access-secret-for-tests',
    accessTtlSeconds: 900,
    refreshSecret: 'refresh-secret-for-tests',
    refreshTtlSeconds: 3600,
  };
  const config = { get: () => jwtConfig } as unknown as ConfigService<AppConfig, true>;

  const users = new UsersService(new InMemoryUsersRepository(db));
  const categories = new CategoriesService(
    new InMemoryCategoriesRepository(db),
    new DomainEventsPublisher(new EventEmitter2()),
  );
  const companies = new CompaniesService(new InMemoryCompaniesRepository(db), events, categories);
  const profilesRepo = new InMemoryStudentProfilesRepository(db);
  const students = new StudentsService(
    profilesRepo,
    new InMemoryAchievementsRepository(db),
    categories,
    new StudentAccessService(profilesRepo, companies),
  );
  const tokens = new AuthTokensService(
    new JwtService(),
    config,
    new InMemoryRefreshSessionsRepository(db),
  );
  const auth = new AuthService(users, students, companies, tokens, events, fakeHasher);
  return { db, emitter, users, tokens, auth };
}

const student = { email: 'amina@x.test', password: 'Passw0rd!', firstName: 'Amina', lastName: 'E' };

describe('AuthService', () => {
  let ctx: ReturnType<typeof setup>;

  beforeEach(async () => {
    ctx = setup();
    await ctx.auth.onModuleInit();
  });

  describe('registration', () => {
    it('registers a student with a profile and returns tokens', async () => {
      const result = await ctx.auth.registerStudent(student);

      expect(result.user).toMatchObject({
        email: 'amina@x.test',
        role: Role.STUDENT,
        status: AccountStatus.ACTIVE,
      });
      expect(result.user.passwordHash).not.toBe(student.password);
      expect(result.accessToken).toEqual(expect.any(String));
      expect(result.refreshToken).toEqual(expect.any(String));
      expect(ctx.db.table(Tables.STUDENT_PROFILES).count()).toBe(1);
    });

    it('registers a company whose verification starts PENDING (BR-02) and emits events', async () => {
      const emitted: string[] = [];
      ctx.emitter.onAny((name: string | string[]) => emitted.push(String(name)));

      const result = await ctx.auth.registerCompany({
        email: 'hr@co.test',
        password: 'Passw0rd!',
        companyName: 'Co',
      });

      const member = ctx.db
        .table<CompanyMember>(Tables.COMPANY_MEMBERS)
        .findOne((m) => m.userId === result.user.id);
      const company = ctx.db.table<Company>(Tables.COMPANIES).findById(member!.companyId);
      expect(member?.role).toBe(CompanyMemberRole.OWNER);
      expect(result.user.role).toBe(Role.COMPANY);
      expect(company?.verificationStatus).toBe(CompanyVerificationStatus.PENDING);
      expect(emitted).toEqual(
        expect.arrayContaining([
          DomainEvent.COMPANY_VERIFICATION_REQUESTED,
          DomainEvent.USER_REGISTERED,
        ]),
      );
    });

    it('rejects a duplicate email (any case) with EMAIL_ALREADY_REGISTERED', async () => {
      await ctx.auth.registerStudent(student);
      await expect(
        ctx.auth.registerStudent({ ...student, email: 'AMINA@x.test' }),
      ).rejects.toMatchObject({
        code: 'EMAIL_ALREADY_REGISTERED',
        status: 409,
      });
    });

    it('removes the account again if creating the profile fails (no half-registered users)', async () => {
      jest
        .spyOn(StudentsService.prototype, 'createProfile')
        .mockRejectedValueOnce(new Error('boom'));
      await expect(ctx.auth.registerStudent(student)).rejects.toThrow('boom');
      expect(await ctx.users.findByEmail(student.email)).toBeNull();
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await ctx.auth.registerStudent(student);
    });

    it('logs in with the right password and records lastLoginAt', async () => {
      const result = await ctx.auth.login({ email: 'Amina@X.test', password: student.password });
      expect(result.user.lastLoginAt).toBeInstanceOf(Date);
    });

    it('rejects a wrong password with INVALID_CREDENTIALS', async () => {
      await expect(
        ctx.auth.login({ email: student.email, password: 'wrong' }),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    });

    it('gives the same error for an unknown email (no account enumeration)', async () => {
      await expect(ctx.auth.login({ email: 'nobody@x.test', password: 'x' })).rejects.toMatchObject(
        {
          code: 'INVALID_CREDENTIALS',
        },
      );
    });

    it('blocks a suspended account (BR-08)', async () => {
      const user = await ctx.users.findByEmail(student.email);
      await ctx.users.setStatus(user!.id, AccountStatus.SUSPENDED);
      await expect(
        ctx.auth.login({ email: student.email, password: student.password }),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_SUSPENDED',
        status: 403,
      });
    });
  });

  describe('refresh tokens', () => {
    it('rotates: returns a new refresh token, and the old one stops working', async () => {
      const { refreshToken: first } = await ctx.auth.registerStudent(student);
      const { refreshToken: second } = await ctx.auth.refresh(first);

      expect(second).not.toBe(first);
      await expect(ctx.auth.refresh(first)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('detects reuse: replaying an old token revokes the whole session family', async () => {
      const { refreshToken: first } = await ctx.auth.registerStudent(student);
      const { refreshToken: second } = await ctx.auth.refresh(first);

      await expect(ctx.auth.refresh(first)).rejects.toMatchObject({ code: 'TOKEN_INVALID' }); // theft signal
      await expect(ctx.auth.refresh(second)).rejects.toMatchObject({ code: 'TOKEN_INVALID' }); // family revoked
    });

    it('refuses to refresh a suspended account and ends its session (BR-08)', async () => {
      const { refreshToken, user } = await ctx.auth.registerStudent(student);
      await ctx.users.setStatus(user.id, AccountStatus.SUSPENDED);
      await expect(ctx.auth.refresh(refreshToken)).rejects.toMatchObject({
        code: 'ACCOUNT_SUSPENDED',
      });
    });

    it('rejects a missing or garbage token', async () => {
      await expect(ctx.auth.refresh(undefined)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
      await expect(ctx.auth.refresh('not.a.jwt')).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('never accepts an access token as a refresh token', async () => {
      const { accessToken } = await ctx.auth.registerStudent(student);
      await expect(ctx.auth.refresh(accessToken)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('logout revokes the session; logout itself never fails', async () => {
      const { refreshToken } = await ctx.auth.registerStudent(student);
      await ctx.auth.logout(refreshToken);
      await expect(ctx.auth.refresh(refreshToken)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
      await expect(ctx.auth.logout('garbage')).resolves.toBeUndefined();
      await expect(ctx.auth.logout(undefined)).resolves.toBeUndefined();
    });
  });

  describe('access tokens', () => {
    it('carry only sub, role and typ, and never verify as a refresh token secret', async () => {
      const { accessToken, user } = await ctx.auth.registerStudent(student);
      const claims = await ctx.tokens.verifyAccessToken(accessToken);
      expect(claims).toMatchObject({ sub: user.id, role: Role.STUDENT, typ: 'access' });
      expect(Object.keys(claims).sort()).toEqual(['exp', 'iat', 'iss', 'role', 'sub', 'typ']);
    });

    it('reject tampered tokens', async () => {
      const { accessToken } = await ctx.auth.registerStudent(student);
      const tampered = accessToken.slice(0, -2) + (accessToken.endsWith('a') ? 'bb' : 'aa');
      await expect(ctx.tokens.verifyAccessToken(tampered)).rejects.toMatchObject({
        code: 'TOKEN_INVALID',
      });
    });
  });
});
