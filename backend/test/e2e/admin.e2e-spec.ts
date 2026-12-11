import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { SeedService } from '../../src/infrastructure/database/seed/seed.service';
import { DEMO_PASSWORD, SeedIds } from '../../src/infrastructure/database/seed/seed-data';

const ADMIN = 'admin@indusready.test';
const AMINA = 'amina.student@indusready.test';
const OMAR = 'omar.student@indusready.test'; // reported oppPublished2 in the seed
const BRIGHTPATH = 'hr@brightpath.test'; // owns oppPublished1 and oppPublished2

/** List responses: the array is `data`, paging is in `meta`. */
type ListBody = { data: Record<string, unknown>[] };

describe('Admin, reports, audit (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const tokens = new Map<string, string>();

  const login = (email: string) =>
    http().post('/api/v1/auth/login').send({ email, password: DEMO_PASSWORD });

  const as = async (email: string) => {
    let token = tokens.get(email);
    if (!token) {
      const res = await login(email).expect(200);
      token = (res.body as { data: { accessToken: string } }).data.accessToken;
      tokens.set(email, token);
    }
    return { Authorization: `Bearer ${token}` };
  };

  const auditActions = async () => {
    const res = await http()
      .get('/api/v1/admin/audit-logs')
      .set(await as(ADMIN))
      .expect(200);
    return (res.body as ListBody).data.map((l) => l.action);
  };

  const notificationTypes = async (email: string) => {
    const res = await http()
      .get('/api/v1/notifications')
      .set(await as(email))
      .expect(200);
    return (res.body as ListBody).data.map((n) => n.type);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await app.get(SeedService).seed();
    tokens.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('keeps every admin route for admins only', async () => {
    for (const path of ['dashboard', 'users', 'reports', 'audit-logs', 'opportunities']) {
      const res = await http()
        .get(`/api/v1/admin/${path}`)
        .set(await as(AMINA))
        .expect(403);
      expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
    }
    await http().get('/api/v1/admin/dashboard').expect(401);
  });

  it('shows the dashboard counts from the seed', async () => {
    const res = await http()
      .get('/api/v1/admin/dashboard')
      .set(await as(ADMIN))
      .expect(200);
    expect(res.body.data).toMatchObject({
      students: 3,
      companies: { total: 2, pendingVerification: 1 },
      openOpportunities: 2,
      applications: { total: 1, byStatus: { UNDER_REVIEW: 1, SUBMITTED: 0 } },
      pendingReports: 1,
    });
  });

  describe('users', () => {
    it('searches by email part and role, without password hashes', async () => {
      const res = await http()
        .get('/api/v1/admin/users?role=STUDENT&email=AMINA')
        .set(await as(ADMIN))
        .expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({ email: AMINA, status: 'ACTIVE' });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      await http()
        .get('/api/v1/admin/users?role=NOPE')
        .set(await as(ADMIN))
        .expect(400);
    });

    it('suspends a user: blocked at once, signed out everywhere, audited; restore lets them in again', async () => {
      const loginRes = await login(AMINA).expect(200);
      const aminaAuth = { Authorization: `Bearer ${loginRes.body.data.accessToken as string}` };
      const cookie = (loginRes.headers['set-cookie'] as unknown as string[])
        .find((c) => c.startsWith('refresh_token='))!
        .split(';')[0];

      const res = await http()
        .post(`/api/v1/admin/users/${SeedIds.studentUser1}/suspend`)
        .set(await as(ADMIN))
        .send({ reason: 'Spamming companies' })
        .expect(200);
      expect(res.body.data.status).toBe('SUSPENDED');

      // The existing access token stops working and the refresh session is gone.
      const blocked = await http().get('/api/v1/notifications').set(aminaAuth).expect(403);
      expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
      await http().post('/api/v1/auth/refresh').set('Cookie', cookie).expect(401);

      await http()
        .post(`/api/v1/admin/users/${SeedIds.studentUser1}/restore`)
        .set(await as(ADMIN))
        .expect(200);
      await login(AMINA).expect(200);
      expect(await auditActions()).toEqual(['user.restored', 'user.suspended']);
    });

    it('refuses to suspend an admin, needs a reason, and 404s for unknown users', async () => {
      const admin = await as(ADMIN);
      const self = await http()
        .post(`/api/v1/admin/users/${SeedIds.adminUser}/suspend`)
        .set(admin)
        .send({ reason: 'Testing' })
        .expect(422);
      expect(self.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
      await http()
        .post(`/api/v1/admin/users/${SeedIds.studentUser1}/suspend`)
        .set(admin)
        .send({})
        .expect(400);
      await http()
        .post('/api/v1/admin/users/00000000-0000-4000-8000-000000009999/suspend')
        .set(admin)
        .send({ reason: 'Testing' })
        .expect(404);
      const restore = await http()
        .post(`/api/v1/admin/users/${SeedIds.studentUser1}/restore`)
        .set(admin)
        .expect(422);
      expect(restore.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('listing moderation', () => {
    it('takes a listing down: hidden, company notified, audited; the company can rework it', async () => {
      const res = await http()
        .post(`/api/v1/admin/opportunities/${SeedIds.oppPublished2}/moderation`)
        .set(await as(ADMIN))
        .send({ action: 'TAKE_DOWN', reason: 'Asks applicants for a fee' })
        .expect(200);
      expect(res.body.data.status).toBe('REJECTED');
      await http().get(`/api/v1/opportunities/${SeedIds.oppPublished2}`).expect(404);
      expect(await notificationTypes(BRIGHTPATH)).toContain('OPPORTUNITY_MODERATED');
      expect(await auditActions()).toEqual(['opportunity.moderated']);

      const draft = await http()
        .post(`/api/v1/companies/me/opportunities/${SeedIds.oppPublished2}/draft`)
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(draft.body.data.status).toBe('DRAFT');
    });

    it('lists listings in any status and rejects moderating a draft', async () => {
      const list = await http()
        .get('/api/v1/admin/opportunities?status=DRAFT')
        .set(await as(ADMIN))
        .expect(200);
      expect((list.body as ListBody).data.map((o) => o.id)).toContain(SeedIds.oppDraft);
      const res = await http()
        .post(`/api/v1/admin/opportunities/${SeedIds.oppDraft}/moderation`)
        .set(await as(ADMIN))
        .send({ action: 'CLOSE', reason: 'Duplicate' })
        .expect(422);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('reports', () => {
    it('lets a student report a listing once; admins are notified', async () => {
      const send = async () =>
        http()
          .post('/api/v1/reports')
          .set(await as(AMINA))
          .send({
            targetType: 'OPPORTUNITY',
            targetId: SeedIds.oppPublished1,
            reason: 'The listing title does not match the job.',
          });
      const res = await send();
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('OPEN');
      const again = await send();
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('CONFLICT');
      expect(await notificationTypes(ADMIN)).toContain('REPORT_CREATED');

      const mine = await http()
        .get('/api/v1/reports/mine')
        .set(await as(AMINA))
        .expect(200);
      expect(mine.body.data).toHaveLength(1);
    });

    it('validates reports: visible targets only, not yourself, admins cannot report', async () => {
      const amina = await as(AMINA);
      const post = (body: object) => http().post('/api/v1/reports').set(amina).send(body);
      const reason = 'This is clearly not right.';
      await post({ targetType: 'OPPORTUNITY', targetId: SeedIds.oppDraft, reason }).expect(404);
      await post({ targetType: 'USER', targetId: SeedIds.studentUser1, reason }).expect(422);
      await post({ targetType: 'USER', targetId: SeedIds.studentUser2, reason: 'short' }).expect(
        400,
      );
      await post({ targetType: 'USER', targetId: SeedIds.studentUser2, reason }).expect(201);
      await http()
        .post('/api/v1/reports')
        .set(await as(ADMIN))
        .send({ targetType: 'USER', targetId: SeedIds.studentUser2, reason })
        .expect(403);
    });

    it('lets an admin review and resolve the seeded report; the reporter is told; audited', async () => {
      const admin = await as(ADMIN);
      const queue = await http().get('/api/v1/admin/reports?status=OPEN').set(admin).expect(200);
      expect(queue.body.data[0]).toMatchObject({
        id: SeedIds.reportOpen,
        reporterUserId: SeedIds.studentUser2,
        target: { type: 'OPPORTUNITY', label: 'Junior Data Analyst', status: 'PUBLISHED' },
      });

      const path = `/api/v1/admin/reports/${SeedIds.reportOpen}/status`;
      await http().post(path).set(admin).send({ status: 'UNDER_REVIEW' }).expect(200);
      await http().post(path).set(admin).send({ status: 'RESOLVED' }).expect(400); // note missing
      const done = await http()
        .post(path)
        .set(admin)
        .send({ status: 'RESOLVED', note: 'The listing was taken down.' })
        .expect(200);
      expect(done.body.data).toMatchObject({
        status: 'RESOLVED',
        handledByUserId: SeedIds.adminUser,
      });

      const again = await http()
        .post(path)
        .set(admin)
        .send({ status: 'REJECTED', note: 'Changed my mind' })
        .expect(422);
      expect(again.body.error.code).toBe('INVALID_STATUS_TRANSITION');

      expect(await notificationTypes(OMAR)).toContain('REPORT_RESOLVED');
      const mine = await http()
        .get('/api/v1/reports/mine')
        .set(await as(OMAR))
        .expect(200);
      expect(mine.body.data[0]).toMatchObject({
        status: 'RESOLVED',
        resolutionNote: 'The listing was taken down.',
      });
      expect(mine.body.data[0]).not.toHaveProperty('handledByUserId');
      // Both moves are audited (BR-06), newest first.
      expect(await auditActions()).toEqual(['report.status_changed', 'report.status_changed']);
    });
  });

  it('filters the audit log by action and records company verification decisions', async () => {
    const admin = await as(ADMIN);
    await http()
      .post(`/api/v1/admin/companies/${SeedIds.companyPending}/verification`)
      .set(admin)
      .send({ decision: 'REJECTED', reason: 'No registration document' })
      .expect(200);
    const res = await http()
      .get('/api/v1/admin/audit-logs?action=company.rejected')
      .set(admin)
      .expect(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        actorUserId: SeedIds.adminUser,
        targetType: 'COMPANY',
        targetId: SeedIds.companyPending,
        metadata: { reason: 'No registration document' },
      }),
    ]);
    await http().get('/api/v1/admin/audit-logs?action=user.deleted').set(admin).expect(400);
  });

  it('audits category changes made by admins (BR-06)', async () => {
    const admin = await as(ADMIN);
    const created = await http()
      .post('/api/v1/categories')
      .set(admin)
      .send({ type: 'SKILL', name: 'Rust' })
      .expect(201);
    const id = created.body.data.id as string;
    await http().patch(`/api/v1/categories/${id}`).set(admin).send({ isActive: false }).expect(200);
    const res = await http()
      .get(`/api/v1/admin/audit-logs?targetType=CATEGORY&targetId=${id}`)
      .set(admin)
      .expect(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({ action: 'category.updated', metadata: { isActive: 'false' } }),
      expect.objectContaining({
        action: 'category.created',
        actorUserId: SeedIds.adminUser,
        metadata: { type: 'SKILL', name: 'Rust' },
      }),
    ]);
  });

  it('never shows the reporter to the reported party', async () => {
    // Amina reports Brightpath's listing; an admin takes it down and resolves the report.
    const report = await http()
      .post('/api/v1/reports')
      .set(await as(AMINA))
      .send({
        targetType: 'OPPORTUNITY',
        targetId: SeedIds.oppPublished1,
        reason: 'The listing title does not match the job.',
      })
      .expect(201);
    const admin = await as(ADMIN);
    await http()
      .post(`/api/v1/admin/opportunities/${SeedIds.oppPublished1}/moderation`)
      .set(admin)
      .send({ action: 'TAKE_DOWN', reason: 'Misleading title' })
      .expect(200);
    await http()
      .post(`/api/v1/admin/reports/${report.body.data.id as string}/status`)
      .set(admin)
      .send({ status: 'RESOLVED', note: 'The listing was taken down.' })
      .expect(200);

    const company = await as(BRIGHTPATH);
    const notes = await http().get('/api/v1/notifications').set(company).expect(200);
    const text = JSON.stringify(notes.body);
    expect(text).not.toContain(SeedIds.studentUser1);
    expect(text).not.toContain(AMINA);
    expect(text).not.toContain(report.body.data.id as string);
    expect(await notificationTypes(BRIGHTPATH)).not.toContain('REPORT_RESOLVED');
    // Report endpoints give the reported company nothing about it either.
    await http().get('/api/v1/admin/reports').set(company).expect(403);
    const mine = await http().get('/api/v1/reports/mine').set(company).expect(200);
    expect(mine.body.data).toEqual([]);
  });
});
