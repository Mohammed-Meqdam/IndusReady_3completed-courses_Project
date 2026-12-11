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

const ADMIN = 'admin@indusready.test';
const AMINA = 'amina.student@indusready.test'; // profile visibility VERIFIED_COMPANIES
const OMAR = 'omar.student@indusready.test'; // PRIVATE
const BRIGHTPATH = 'hr@brightpath.test'; // APPROVED company
const ORBIT = 'hr@orbit-robotics.test'; // PENDING company

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

describe('Profiles, companies, documents, categories (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const tokens = new Map<string, string>();

  /** Access token for a demo account (cached per test; the seed resets sessions). */
  const tokenFor = async (email: string): Promise<string> => {
    const cached = tokens.get(email);
    if (cached) return cached;
    const res = await http()
      .post('/api/v1/auth/login')
      .send({ email, password: DEMO_PASSWORD })
      .expect(200);
    const token = (res.body as { data: { accessToken: string } }).data.accessToken;
    tokens.set(email, token);
    return token;
  };
  const as = async (email: string) => ({ Authorization: `Bearer ${await tokenFor(email)}` });

  const uploadPdf = (auth: Record<string, string>, type = 'CV') =>
    http()
      .post('/api/v1/documents')
      .set(auth)
      .field('type', type)
      .attach('file', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });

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

  describe('categories', () => {
    it('are readable without a token and filterable by type', async () => {
      const res = await http().get('/api/v1/categories?type=INDUSTRY').expect(200);
      const items = res.body.data as { type: string }[];
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((c) => c.type === 'INDUSTRY')).toBe(true);
    });

    it('are managed by admins only', async () => {
      const body = { type: 'SKILL', name: 'Rust' };
      const denied = await http()
        .post('/api/v1/categories')
        .set(await as(AMINA))
        .send(body)
        .expect(403);
      expect(denied.body.error.code).toBe('ROLE_NOT_ALLOWED');
      const created = await http()
        .post('/api/v1/categories')
        .set(await as(ADMIN))
        .send(body)
        .expect(201);
      expect(created.body.data).toMatchObject({ name: 'Rust', slug: 'rust', isActive: true });
      await http()
        .post('/api/v1/categories')
        .set(await as(ADMIN))
        .send(body)
        .expect(409);
    });
  });

  describe('student profiles', () => {
    it('lets a student read and update their own profile', async () => {
      const res = await http()
        .patch('/api/v1/students/me/profile')
        .set(await as(OMAR))
        .send({ headline: 'Aspiring backend developer', profileVisibility: 'VERIFIED_COMPANIES' })
        .expect(200);
      expect(res.body.data).toMatchObject({
        headline: 'Aspiring backend developer',
        profileVisibility: 'VERIFIED_COMPANIES',
      });
      const me = await http()
        .get('/api/v1/students/me/profile')
        .set(await as(OMAR))
        .expect(200);
      expect(me.body.data.headline).toBe('Aspiring backend developer');
    });

    it('shows a profile to an approved company only when the student shares it (BR-07)', async () => {
      await http()
        .get(`/api/v1/students/${SeedIds.studentUser1}/profile`)
        .set(await as(BRIGHTPATH))
        .expect(200);
      const hidden = await http()
        .get(`/api/v1/students/${SeedIds.studentUser2}/profile`)
        .set(await as(BRIGHTPATH))
        .expect(404);
      expect(hidden.body.error.code).toBe('NOT_FOUND');
      // a PENDING company sees nothing, even a shared profile
      await http()
        .get(`/api/v1/students/${SeedIds.studentUser1}/profile`)
        .set(await as(ORBIT))
        .expect(404);
      // students can't browse each other
      await http()
        .get(`/api/v1/students/${SeedIds.studentUser1}/profile`)
        .set(await as(OMAR))
        .expect(403);
    });
  });

  describe('companies', () => {
    it('public pages show approved companies only', async () => {
      const res = await http().get(`/api/v1/companies/${SeedIds.companyApproved}`).expect(200);
      expect(res.body.data).not.toHaveProperty('verificationStatus');
      await http().get(`/api/v1/companies/${SeedIds.companyPending}`).expect(404);
    });

    it('lets the owner edit the profile with a valid industry', async () => {
      const res = await http()
        .patch('/api/v1/companies/me')
        .set(await as(ORBIT))
        .send({
          industryId: SeedCategoryIds.industryEngineering,
          description: 'Robots for warehouses',
        })
        .expect(200);
      expect(res.body.data).toMatchObject({
        myRole: 'OWNER',
        description: 'Robots for warehouses',
      });
      expect(res.body.data.industry.id).toBe(SeedCategoryIds.industryEngineering);

      const bad = await http()
        .patch('/api/v1/companies/me')
        .set(await as(ORBIT))
        .send({ industryId: SeedIds.adminUser })
        .expect(400);
      expect(bad.body.error.code).toBe('VALIDATION_FAILED');
      // approved companies keep the verified name
      const locked = await http()
        .patch('/api/v1/companies/me')
        .set(await as(BRIGHTPATH))
        .send({ name: 'Other Name' })
        .expect(422);
      expect(locked.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
    });

    it('runs the verification flow: queue, reject with reason, resubmit, approve', async () => {
      const admin = await as(ADMIN);
      const queue = await http()
        .get('/api/v1/admin/companies?verificationStatus=PENDING')
        .set(admin)
        .expect(200);
      expect((queue.body.data as { id: string }[]).map((c) => c.id)).toEqual([
        SeedIds.companyPending,
      ]);
      expect(queue.body.meta).toMatchObject({ total: 1, page: 1 });

      const url = `/api/v1/admin/companies/${SeedIds.companyPending}/verification`;
      const noReason = await http().post(url).set(admin).send({ decision: 'REJECTED' }).expect(400);
      expect(noReason.body.error.details[0].field).toBe('reason');

      const rejected = await http()
        .post(url)
        .set(admin)
        .send({ decision: 'REJECTED', reason: 'Website does not load' })
        .expect(200);
      expect(rejected.body.data).toMatchObject({
        verificationStatus: 'REJECTED',
        rejectionReason: 'Website does not load',
      });

      const mine = await http()
        .get('/api/v1/companies/me')
        .set(await as(ORBIT))
        .expect(200);
      expect(mine.body.data.rejectionReason).toBe('Website does not load');
      await http()
        .post('/api/v1/companies/me/verification-request')
        .set(await as(ORBIT))
        .expect(200);

      const approved = await http().post(url).set(admin).send({ decision: 'APPROVED' }).expect(200);
      expect(approved.body.data).toMatchObject({
        verificationStatus: 'APPROVED',
        verifiedByUserId: SeedIds.adminUser,
      });
      const again = await http()
        .post(url)
        .set(admin)
        .send({ decision: 'REJECTED', reason: 'Changed my mind' })
        .expect(422);
      expect(again.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });

    it('keeps admin routes for admins', async () => {
      await http()
        .get('/api/v1/admin/companies')
        .set(await as(BRIGHTPATH))
        .expect(403);
    });
  });

  describe('documents', () => {
    it('uploads, lists and deletes a document', async () => {
      const up = await uploadPdf(await as(AMINA)).expect(201);
      expect(up.body.data).toMatchObject({
        type: 'CV',
        mimeType: 'application/pdf',
        originalName: 'cv.pdf',
      });
      expect(up.body.data).not.toHaveProperty('storageKey');

      const list = await http()
        .get('/api/v1/documents/me')
        .set(await as(AMINA))
        .expect(200);
      // Amina also has her seeded CV (sent with her application)
      expect((list.body.data as { id: string }[]).map((d) => d.id)).toEqual(
        expect.arrayContaining([up.body.data.id, SeedIds.documentAminaCv]),
      );

      await http()
        .delete(`/api/v1/documents/${up.body.data.id}`)
        .set(await as(AMINA))
        .expect(204);
      const after = await http()
        .get('/api/v1/documents/me')
        .set(await as(AMINA))
        .expect(200);
      expect((after.body.data as { id: string }[]).map((d) => d.id)).toEqual([
        SeedIds.documentAminaCv,
      ]);
    });

    it('checks the real file type and the size limit', async () => {
      const fake = await http()
        .post('/api/v1/documents')
        .set(await as(AMINA))
        .field('type', 'CV')
        .attach('file', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(100)]), {
          filename: 'cv.pdf',
          contentType: 'application/pdf',
        })
        .expect(415);
      expect(fake.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');

      const big = await http()
        .post('/api/v1/documents')
        .set(await as(AMINA))
        .field('type', 'CV')
        .attach('file', Buffer.concat([PDF, Buffer.alloc(1024 * 1024 + 1)]), {
          filename: 'big.pdf',
          contentType: 'application/pdf',
        })
        .expect(413);
      expect(big.body.error.code).toBe('FILE_TOO_LARGE');

      const noType = await http()
        .post('/api/v1/documents')
        .set(await as(AMINA))
        .attach('file', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' })
        .expect(400);
      expect(noType.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('lets an approved company download a shared CV, and hides it from everyone else', async () => {
      const id = (await uploadPdf(await as(AMINA)).expect(201)).body.data.id as string;

      const dl = await http()
        .get(`/api/v1/documents/${id}/download`)
        .set(await as(BRIGHTPATH))
        .expect(200);
      expect(dl.headers['content-type']).toContain('application/pdf');
      expect(dl.headers['content-disposition']).toMatch(/^attachment; filename="cv.pdf"/);
      expect(Buffer.from(dl.body as Buffer).equals(PDF)).toBe(true);

      await http()
        .get(`/api/v1/documents/${id}/download`)
        .set(await as(OMAR))
        .expect(404);
      await http()
        .get(`/api/v1/documents/${id}/download`)
        .set(await as(ORBIT))
        .expect(404);
      await http()
        .get(`/api/v1/documents/${id}/download`)
        .set(await as(ADMIN))
        .expect(404);
      await http().get(`/api/v1/documents/${id}/download`).expect(401);
    });

    it('replaces the file of my document only', async () => {
      const id = (await uploadPdf(await as(AMINA), 'CERTIFICATE').expect(201)).body.data
        .id as string;
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );
      const res = await http()
        .put(`/api/v1/documents/${id}/file`)
        .set(await as(AMINA))
        .attach('file', png, { filename: 'cert.png', contentType: 'image/png' })
        .expect(200);
      expect(res.body.data).toMatchObject({ id, mimeType: 'image/png', originalName: 'cert.png' });

      await http()
        .put(`/api/v1/documents/${id}/file`)
        .set(await as(OMAR))
        .attach('file', png, { filename: 'x.png', contentType: 'image/png' })
        .expect(404);
    });
  });
});
