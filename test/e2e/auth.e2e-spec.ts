import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Roles } from '../../src/common/decorators/roles.decorator';
import { SeedService } from '../../src/infrastructure/database/seed/seed.service';
import { DEMO_PASSWORD } from '../../src/infrastructure/database/seed/seed-data';
import { UsersService } from '../../src/modules/users/users.service';
import { AccountStatus, Role } from '../../src/shared/constants';

/* Test-only routes to prove the global guards before real admin/company routes exist. */
@Controller('test-auth')
class GuardTestController {
  @Get('any-user') anyUser() {
    return { ok: true };
  }
  @Roles(Role.ADMIN)
  @Get('admin-only')
  adminOnly() {
    return { ok: true };
  }
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  const login = (email: string, password = DEMO_PASSWORD) =>
    http().post('/api/v1/auth/login').send({ email, password });

  const refreshCookie = (res: request.Response): string => {
    const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
    const cookie = raw?.find((c) => c.startsWith('refresh_token='));
    if (!cookie) throw new Error('no refresh cookie');
    return cookie.split(';')[0];
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [GuardTestController],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await app.get(SeedService).seed(); // every test starts from the same demo data
  });

  afterAll(async () => {
    await app.close();
  });

  describe('registration', () => {
    it('registers a student: 201, tokens, user summary, httpOnly refresh cookie', async () => {
      const res = await http()
        .post('/api/v1/auth/register/student')
        .send({
          email: 'New.Student@Uni.test',
          password: 'Passw0rd!',
          firstName: 'New',
          lastName: 'Student',
        })
        .expect(201);

      expect(res.body.data).toMatchObject({
        tokenType: 'Bearer',
        expiresIn: 900,
        accessToken: expect.any(String),
        user: { email: 'new.student@uni.test', role: 'STUDENT', status: 'ACTIVE' },
      });
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain('refresh');

      const cookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Path=/api/v1/auth');
      expect(cookie).toContain('SameSite=Strict');
    });

    it('registers a company representative', async () => {
      const res = await http()
        .post('/api/v1/auth/register/company')
        .send({
          email: 'hr@newco.test',
          password: 'Passw0rd!',
          companyName: 'NewCo',
          website: 'https://newco.test',
        })
        .expect(201);
      expect(res.body.data.user.role).toBe('COMPANY');
    });

    it('rejects a duplicate email with 409 EMAIL_ALREADY_REGISTERED', async () => {
      const res = await http()
        .post('/api/v1/auth/register/student')
        .send({
          email: 'AMINA.student@indusready.test',
          password: 'Passw0rd!',
          firstName: 'A',
          lastName: 'B',
        })
        .expect(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('rejects weak passwords and bad emails with field details', async () => {
      const res = await http()
        .post('/api/v1/auth/register/student')
        .send({ email: 'nope', password: 'short', firstName: '', lastName: 'B' })
        .expect(400);
      const fields = (res.body.error.details as { field: string }[]).map((d) => d.field);
      expect(fields).toEqual(expect.arrayContaining(['email', 'password', 'firstName']));
    });

    it('cannot self-register as ADMIN (BR-09): extra fields like role are rejected', async () => {
      const res = await http()
        .post('/api/v1/auth/register/student')
        .send({
          email: 'x@x.test',
          password: 'Passw0rd!',
          firstName: 'X',
          lastName: 'Y',
          role: 'ADMIN',
        })
        .expect(400);
      expect(res.body.error.details).toEqual([
        { field: 'role', message: 'property role should not exist' },
      ]);
    });
  });

  describe('login', () => {
    it('logs in a seeded user and returns the role for dashboard routing', async () => {
      const res = await login('hr@brightpath.test').expect(200);
      expect(res.body.data.user).toMatchObject({ role: 'COMPANY', status: 'ACTIVE' });
    });

    it('rejects a wrong password with 401 INVALID_CREDENTIALS', async () => {
      const res = await login('amina.student@indusready.test', 'Wrong-pass1').expect(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('blocks a suspended account with 403 ACCOUNT_SUSPENDED (BR-08)', async () => {
      const res = await login('lina.student@indusready.test').expect(403);
      expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });
  });

  describe('protected routes', () => {
    it('GET /auth/me returns the account for a valid token', async () => {
      const token = (await login('amina.student@indusready.test')).body.data.accessToken as string;
      const res = await http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body.data).toMatchObject({
        email: 'amina.student@indusready.test',
        role: 'STUDENT',
      });
      expect(res.body.data.lastLoginAt).toEqual(expect.any(String));
    });

    it('returns 401 UNAUTHENTICATED without a token and TOKEN_INVALID with a bad one', async () => {
      expect((await http().get('/api/v1/auth/me').expect(401)).body.error.code).toBe(
        'UNAUTHENTICATED',
      );
      const bad = await http()
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer abc.def.ghi')
        .expect(401);
      expect(bad.body.error.code).toBe('TOKEN_INVALID');
    });

    it('denies a student on an admin route with 403 ROLE_NOT_ALLOWED (BR-01)', async () => {
      const token = (await login('amina.student@indusready.test')).body.data.accessToken as string;
      const res = await http()
        .get('/api/v1/test-auth/admin-only')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
    });

    it('lets the seeded admin through the admin route', async () => {
      const token = (await login('admin@indusready.test')).body.data.accessToken as string;
      await http()
        .get('/api/v1/test-auth/admin-only')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    });

    it('blocks a token immediately once the account is suspended (BR-08)', async () => {
      const res = await login('omar.student@indusready.test');
      const token = res.body.data.accessToken as string;
      await http()
        .get('/api/v1/test-auth/any-user')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await app
        .get(UsersService)
        .setStatus(res.body.data.user.id as string, AccountStatus.SUSPENDED);

      const blocked = await http()
        .get('/api/v1/test-auth/any-user')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });
  });

  describe('refresh and logout', () => {
    it('refreshes with the cookie, rotates it, and rejects the old cookie afterwards', async () => {
      const first = refreshCookie(await login('amina.student@indusready.test'));

      const res = await http().post('/api/v1/auth/refresh').set('Cookie', first).expect(200);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      const second = refreshCookie(res);
      expect(second).not.toBe(first);

      const replay = await http().post('/api/v1/auth/refresh').set('Cookie', first).expect(401);
      expect(replay.body.error.code).toBe('TOKEN_INVALID');
      // reuse detected -> the newer token of the same login is revoked too
      await http().post('/api/v1/auth/refresh').set('Cookie', second).expect(401);
    });

    it('returns 401 TOKEN_INVALID without a cookie', async () => {
      const res = await http().post('/api/v1/auth/refresh').expect(401);
      expect(res.body.error.code).toBe('TOKEN_INVALID');
    });

    it('logout returns 204, clears the cookie and revokes the session', async () => {
      const cookie = refreshCookie(await login('amina.student@indusready.test'));
      const res = await http().post('/api/v1/auth/logout').set('Cookie', cookie).expect(204);
      expect((res.headers['set-cookie'] as unknown as string[]).join(';')).toMatch(
        /refresh_token=;/,
      );
      await http().post('/api/v1/auth/refresh').set('Cookie', cookie).expect(401);
    });
  });
});
