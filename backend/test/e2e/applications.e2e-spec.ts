import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { SeedService } from '../../src/infrastructure/database/seed/seed.service';
import { DEMO_PASSWORD, SeedIds } from '../../src/infrastructure/database/seed/seed-data';

const AMINA = 'amina.student@indusready.test'; // applied to oppPublished1 (UNDER_REVIEW)
const OMAR = 'omar.student@indusready.test'; // PRIVATE profile, data science
const BRIGHTPATH = 'hr@brightpath.test'; // owns the published listings
const ORBIT = 'hr@orbit-robotics.test';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

describe('Applications, notifications, recommendations (e2e)', () => {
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

  /** Uploads a CV for this student and returns its id. */
  const uploadCv = async (email: string) => {
    const res = await http()
      .post('/api/v1/documents')
      .set(await as(email))
      .field('type', 'CV')
      .attach('file', PDF, { filename: 'omar-cv.pdf', contentType: 'application/pdf' })
      .expect(201);
    return res.body.data.id as string;
  };

  /** Omar uploads a CV and applies to the backend internship with it. */
  const omarApplies = async () => {
    const cvId = await uploadCv(OMAR);
    const res = await http()
      .post('/api/v1/students/me/applications')
      .set(await as(OMAR))
      .send({
        opportunityId: SeedIds.oppPublished1,
        coverLetter: 'I like APIs.',
        cvDocumentId: cvId,
      })
      .expect(201);
    return { applicationId: res.body.data.id as string, cvId };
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

  describe('applying', () => {
    it('shows the seeded application with its history', async () => {
      const res = await http()
        .get('/api/v1/students/me/applications')
        .set(await as(AMINA))
        .expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({ status: 'UNDER_REVIEW', canWithdraw: true });
      const detail = await http()
        .get(`/api/v1/students/me/applications/${SeedIds.applicationAmina}`)
        .set(await as(AMINA))
        .expect(200);
      expect((detail.body.data.history as { toStatus: string }[]).map((h) => h.toStatus)).toEqual([
        'SUBMITTED',
        'UNDER_REVIEW',
      ]);
    });

    it('FR-25: requires a CV, and only my own CV', async () => {
      const auth = await as(OMAR);
      const url = '/api/v1/students/me/applications';
      const missing = await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppPublished2 })
        .expect(400);
      expect(missing.body.error).toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(missing.body.error.details[0].field).toBe('cvDocumentId');
      const aminasCv = await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppPublished2, cvDocumentId: SeedIds.documentAminaCv })
        .expect(400);
      expect(aminasCv.body.error.details[0].field).toBe('cvDocumentId');
    });

    it('enforces BR-03 and BR-04', async () => {
      const auth = await as(OMAR);
      const url = '/api/v1/students/me/applications';
      const cvDocumentId = await uploadCv(OMAR);
      const expired = await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppExpired, cvDocumentId })
        .expect(422);
      expect(expired.body.error.code).toBe('OPPORTUNITY_NOT_OPEN');
      await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppClosed, cvDocumentId })
        .expect(422);

      await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppPublished2, cvDocumentId })
        .expect(201);
      const dup = await http()
        .post(url)
        .set(auth)
        .send({ opportunityId: SeedIds.oppPublished2, cvDocumentId })
        .expect(409);
      expect(dup.body.error.code).toBe('APPLICATION_DUPLICATE');
    });

    it('lets only students apply', async () => {
      const res = await http()
        .post('/api/v1/students/me/applications')
        .set(await as(BRIGHTPATH))
        .send({ opportunityId: SeedIds.oppPublished1 })
        .expect(403);
      expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
    });
  });

  describe('the CV is locked to the application', () => {
    it('keeps the submitted CV: replacing makes a new one, deleting is refused while active', async () => {
      const { applicationId, cvId } = await omarApplies();
      const omar = await as(OMAR);

      const inUse = await http().delete(`/api/v1/documents/${cvId}`).set(omar).expect(409);
      expect(inUse.body.error.code).toBe('DOCUMENT_IN_USE');

      const newer = await http()
        .put(`/api/v1/documents/${cvId}/file`)
        .set(omar)
        .attach('file', Buffer.concat([PDF, Buffer.from('% v2\n')]), {
          filename: 'omar-cv-v2.pdf',
          contentType: 'application/pdf',
        })
        .expect(200);
      expect(newer.body.data.id).not.toBe(cvId);

      // the company still gets exactly the CV that was submitted
      const sent = await http()
        .get(`/api/v1/companies/me/applications/${applicationId}/cv`)
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(sent.headers['content-disposition']).toMatch(/filename="omar-cv.pdf"/);
      expect(Buffer.from(sent.body as Buffer).equals(PDF)).toBe(true);

      await http()
        .post(`/api/v1/students/me/applications/${applicationId}/withdraw`)
        .set(omar)
        .expect(200);
      await http().delete(`/api/v1/documents/${cvId}`).set(omar).expect(204);
    });

    it('the seeded application has its CV too', async () => {
      const res = await http()
        .get(`/api/v1/companies/me/applications/${SeedIds.applicationAmina}/cv`)
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(res.headers['content-type']).toContain('application/pdf');
    });
  });

  describe('company side and BR-07', () => {
    it('shares the profile and only the attached CV while the application is active', async () => {
      const { applicationId, cvId } = await omarApplies();
      const company = await as(BRIGHTPATH);

      await http().get(`/api/v1/students/${SeedIds.studentUser2}/profile`).set(company).expect(200);
      const cv = await http()
        .get(`/api/v1/companies/me/applications/${applicationId}/cv`)
        .set(company)
        .expect(200);
      expect(cv.headers['content-disposition']).toMatch(/^attachment; filename="omar-cv.pdf"/);
      // the general document endpoint stays closed: the application shares this CV only
      await http().get(`/api/v1/documents/${cvId}/download`).set(company).expect(404);

      await http()
        .post(`/api/v1/students/me/applications/${applicationId}/withdraw`)
        .set(await as(OMAR))
        .expect(200);
      await http().get(`/api/v1/students/${SeedIds.studentUser2}/profile`).set(company).expect(404);
      await http()
        .get(`/api/v1/companies/me/applications/${applicationId}/cv`)
        .set(company)
        .expect(404);
    });

    it('moves applications through the map and notifies the student', async () => {
      const { applicationId } = await omarApplies();
      const company = await as(BRIGHTPATH);
      const url = `/api/v1/companies/me/applications/${applicationId}/status`;

      const skip = await http().post(url).set(company).send({ status: 'SELECTED' }).expect(422);
      expect(skip.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      await http().post(url).set(company).send({ status: 'WITHDRAWN' }).expect(400); // not a company action
      const res = await http()
        .post(url)
        .set(company)
        .send({ status: 'UNDER_REVIEW', note: 'Thanks!' })
        .expect(200);
      expect(res.body.data.allowedNextStatuses).toEqual(
        expect.arrayContaining(['SHORTLISTED', 'REJECTED']),
      );

      const omar = await as(OMAR);
      const count = await http().get('/api/v1/notifications/unread-count').set(omar).expect(200);
      expect(count.body.data.unread).toBe(1);
      const list = await http().get('/api/v1/notifications').set(omar).expect(200);
      expect(list.body.data[0]).toMatchObject({
        type: 'APPLICATION_STATUS_CHANGED',
        entityType: 'APPLICATION',
        entityId: applicationId,
      });
      await http().post(`/api/v1/notifications/${list.body.data[0].id}/read`).set(omar).expect(204);
      const after = await http().get('/api/v1/notifications/unread-count').set(omar).expect(200);
      expect(after.body.data.unread).toBe(0);
      // someone else's notification is not found
      await http()
        .post(`/api/v1/notifications/${list.body.data[0].id}/read`)
        .set(await as(AMINA))
        .expect(404);
    });

    it('lists applicants of my listings only (BR-05)', async () => {
      await omarApplies();
      const mine = await http()
        .get(
          `/api/v1/companies/me/applications?opportunityId=${SeedIds.oppPublished1}&sort=createdAt:asc`,
        )
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(
        (mine.body.data as { student: { firstName: string } }[]).map((a) => a.student.firstName),
      ).toEqual(['Amina', 'Omar']);
      const other = await http()
        .get('/api/v1/companies/me/applications')
        .set(await as(ORBIT))
        .expect(200);
      expect(other.body.data).toHaveLength(0);
      await http()
        .get(`/api/v1/companies/me/applications/${SeedIds.applicationAmina}`)
        .set(await as(ORBIT))
        .expect(404);
    });

    it('tells company members about new applications', async () => {
      await omarApplies();
      const list = await http()
        .get('/api/v1/notifications?unreadOnly=true')
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(list.body.data[0].type).toBe('APPLICATION_SUBMITTED');
      const all = await http()
        .post('/api/v1/notifications/read-all')
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(all.body.data.updated).toBeGreaterThan(0);
    });
  });

  describe('recommendations', () => {
    it('ranks by focus domain and skills, and explains why', async () => {
      const res = await http()
        .get('/api/v1/students/me/recommendations')
        .set(await as(OMAR))
        .expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        opportunity: { id: SeedIds.oppPublished2 },
        score: 7,
      });
      expect((res.body.data[0].reasons as { code: string }[]).map((r) => r.code)).toEqual([
        'FOCUS_DOMAIN',
        'SKILLS',
      ]);
    });

    it('skips listings I already applied to', async () => {
      // Amina matches the backend internship best, but she has applied to it.
      const res = await http()
        .get('/api/v1/students/me/recommendations')
        .set(await as(AMINA))
        .expect(200);
      expect(
        (res.body.data as { opportunity: { id: string } }[]).map((r) => r.opportunity.id),
      ).not.toContain(SeedIds.oppPublished1);
    });
  });
});
