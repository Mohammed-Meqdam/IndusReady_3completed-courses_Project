import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { SeedService } from '../../src/infrastructure/database/seed/seed.service';
import {
  DEMO_PASSWORD,
  SeedCategoryIds,
  SeedIds,
} from '../../src/infrastructure/database/seed/seed-data';

const AMINA = 'amina.student@indusready.test';
const BRIGHTPATH = 'hr@brightpath.test'; // APPROVED, owns the seeded listings
const ORBIT = 'hr@orbit-robotics.test'; // PENDING

type Item = { id: string; title: string; isOpen: boolean };

describe('Opportunities (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const tokens = new Map<string, string>();

  const as = async (email: string) => {
    let token = tokens.get(email);
    if (!token) {
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email, password: DEMO_PASSWORD })
        .expect(200);
      token = (res.body as { data: { accessToken: string } }).data.accessToken;
      tokens.set(email, token);
    }
    return { Authorization: `Bearer ${token}` };
  };
  const ids = (res: request.Response) => (res.body.data as Item[]).map((i) => i.id).sort();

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

  describe('public search', () => {
    it('lists open published listings to guests', async () => {
      const res = await http().get('/api/v1/opportunities').expect(200);
      expect(ids(res)).toEqual([SeedIds.oppPublished1, SeedIds.oppPublished2]);
      expect(res.body.meta).toMatchObject({ total: 2, page: 1 });
      expect((res.body.data as Item[]).every((i) => i.isOpen)).toBe(true);
    });

    it('can include listings past their deadline', async () => {
      const res = await http().get('/api/v1/opportunities?includeExpired=true').expect(200);
      expect(ids(res)).toContain(SeedIds.oppExpired);
      expect(ids(res)).not.toContain(SeedIds.oppClosed);
    });

    it('filters by keyword, type, focus domain, skill and remote', async () => {
      const get = (qs: string) => http().get(`/api/v1/opportunities?${qs}`).expect(200).then(ids);
      expect(await get('q=nestjs')).toEqual([SeedIds.oppPublished1]);
      expect(await get('type=ENTRY_LEVEL_JOB')).toEqual([SeedIds.oppPublished2]);
      expect(await get(`focusDomainId=${SeedCategoryIds.domainData}`)).toEqual([
        SeedIds.oppPublished2,
      ]);
      expect(await get(`skillId=${SeedCategoryIds.skillNode}`)).toEqual([SeedIds.oppPublished1]);
      expect(await get('isRemote=false')).toEqual([SeedIds.oppPublished1]);
      expect(await get('location=cairo')).toEqual([SeedIds.oppPublished1]);
    });

    it('validates query parameters', async () => {
      const bad = await http().get('/api/v1/opportunities?sort=description:asc').expect(400);
      expect(bad.body.error.details[0].field).toBe('sort');
      await http().get('/api/v1/opportunities?isRemote=yes').expect(400);
      await http().get('/api/v1/opportunities?type=FULL_TIME').expect(400);
    });

    it('shows published listings only on the detail page', async () => {
      const res = await http().get(`/api/v1/opportunities/${SeedIds.oppPublished1}`).expect(200);
      expect(res.body.data).toMatchObject({
        title: 'Backend Developer Intern (Node.js)',
        company: { id: SeedIds.companyApproved, name: expect.any(String) as string },
        isOpen: true,
      });
      expect(res.body.data.skills.length).toBeGreaterThan(0);
      await http().get(`/api/v1/opportunities/${SeedIds.oppDraft}`).expect(404);
      await http().get(`/api/v1/opportunities/${SeedIds.oppClosed}`).expect(404);
    });
  });

  describe('company listings', () => {
    const body = {
      title: 'Cloud Support Intern',
      description: 'Help customers run their services on our cloud platform.',
      type: 'INTERNSHIP',
      focusDomainId: SeedCategoryIds.domainCloud,
      skillIds: [SeedCategoryIds.skillDocker],
      location: 'Giza',
      deadline: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString(),
    };

    it('runs the lifecycle: create draft, publish, appear in search, close', async () => {
      const auth = await as(BRIGHTPATH);
      const created = await http()
        .post('/api/v1/companies/me/opportunities')
        .set(auth)
        .send(body)
        .expect(201);
      const id = created.body.data.id as string;
      expect(created.body.data.status).toBe('DRAFT');

      const published = await http()
        .post(`/api/v1/companies/me/opportunities/${id}/publish`)
        .set(auth)
        .expect(200);
      expect(published.body.data).toMatchObject({ status: 'PUBLISHED', isOpen: true });
      const search = await http()
        .get(`/api/v1/opportunities?focusDomainId=${SeedCategoryIds.domainCloud}`)
        .expect(200);
      expect(ids(search)).toEqual([id]);

      await http().post(`/api/v1/companies/me/opportunities/${id}/close`).set(auth).expect(200);
      await http().get(`/api/v1/opportunities/${id}`).expect(404);
      const mine = await http()
        .get('/api/v1/companies/me/opportunities?status=CLOSED')
        .set(auth)
        .expect(200);
      expect(ids(mine)).toEqual([SeedIds.oppClosed, id].sort());
    });

    it('blocks publishing for a pending company (BR-02)', async () => {
      const res = await http()
        .post(`/api/v1/companies/me/opportunities/${SeedIds.oppPendingCompanyDraft}/publish`)
        .set(await as(ORBIT))
        .expect(403);
      expect(res.body.error.code).toBe('COMPANY_NOT_APPROVED');
    });

    it("hides other companies' listings (BR-05) and keeps students out", async () => {
      await http()
        .get(`/api/v1/companies/me/opportunities/${SeedIds.oppDraft}`)
        .set(await as(ORBIT))
        .expect(404);
      await http()
        .patch(`/api/v1/companies/me/opportunities/${SeedIds.oppDraft}`)
        .set(await as(ORBIT))
        .send({ title: 'Taken over' })
        .expect(404);
      const student = await http()
        .post('/api/v1/companies/me/opportunities')
        .set(await as(AMINA))
        .send(body)
        .expect(403);
      expect(student.body.error.code).toBe('ROLE_NOT_ALLOWED');
    });

    it('validates the listing', async () => {
      const res = await http()
        .post('/api/v1/companies/me/opportunities')
        .set(await as(BRIGHTPATH))
        .send({
          ...body,
          deadline: '2020-01-01T00:00:00Z',
          skillIds: [SeedCategoryIds.domainCloud],
        })
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('deletes drafts only', async () => {
      const auth = await as(BRIGHTPATH);
      const live = await http()
        .delete(`/api/v1/companies/me/opportunities/${SeedIds.oppPublished1}`)
        .set(auth)
        .expect(422);
      expect(live.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
      await http()
        .delete(`/api/v1/companies/me/opportunities/${SeedIds.oppDraft}`)
        .set(auth)
        .expect(204);
    });
  });

  describe('saved listings', () => {
    it('lists, saves and unsaves', async () => {
      const auth = await as(AMINA);
      const url = '/api/v1/students/me/saved-opportunities';
      const start = await http().get(url).set(auth).expect(200);
      expect(start.body.data[0].opportunity.id).toBe(SeedIds.oppPublished1);

      await http().put(`${url}/${SeedIds.oppPublished2}`).set(auth).expect(204);
      await http().put(`${url}/${SeedIds.oppPublished2}`).set(auth).expect(204);
      const after = await http().get(url).set(auth).expect(200);
      expect(after.body.meta.total).toBe(2);
      expect(after.body.data[0].opportunity.id).toBe(SeedIds.oppPublished2);

      await http().delete(`${url}/${SeedIds.oppPublished2}`).set(auth).expect(204);
      await http().put(`${url}/${SeedIds.oppDraft}`).set(auth).expect(404);
      await http()
        .get(url)
        .set(await as(BRIGHTPATH))
        .expect(403);
    });
  });
});
