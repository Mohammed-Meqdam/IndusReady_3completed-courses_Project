import { Body, Controller, Get, INestApplication, Post, Query } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsString, Min, MinLength, ValidateNested } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { Public } from '../../src/common/decorators/public.decorator';
import { PaginatedResult, PaginationQueryDto } from '../../src/common/dto/pagination.dto';
import { AppError } from '../../src/common/errors/app-error';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import {
  InMemoryDatabase,
  Tables,
} from '../../src/infrastructure/database/in-memory/in-memory-database';
import { SEED_ACCOUNTS } from '../../src/infrastructure/database/seed/seed-data';

/* A throwaway controller, registered only in this test, to exercise the global
   foundation (envelope, errors, validation, pagination) before real modules exist. */
class AddressDto {
  @IsString() @MinLength(2) city: string;
}
class CreateThingDto {
  @IsEmail() email: string;
  @IsInt() @Min(1) quantity: number;
  @ValidateNested() @Type(() => AddressDto) address: AddressDto;
}

@Public()
@Controller('test-foundation')
class FoundationTestController {
  @Get('object') object() {
    return { hello: 'world' };
  }
  @Get('paged') paged(@Query() q: PaginationQueryDto) {
    return PaginatedResult.of([{ n: 1 }, { n: 2 }], 42, q.page, q.limit);
  }
  @Post('things') create(@Body() dto: CreateThingDto) {
    return dto;
  }
  @Get('duplicate') duplicate() {
    throw new AppError('APPLICATION_DUPLICATE');
  }
  @Get('crash') crash() {
    throw new Error('database password is hunter2'); // must never reach the client
  }
}

describe('Core foundation (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [FoundationTestController],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('success envelope', () => {
    it('wraps plain objects', async () => {
      const res = await http().get('/api/v1/test-foundation/object').expect(200);
      expect(res.body).toEqual({ success: true, data: { hello: 'world' } });
    });

    it('puts pagination in meta', async () => {
      const res = await http().get('/api/v1/test-foundation/paged?page=2&limit=10').expect(200);
      expect(res.body).toEqual({
        success: true,
        data: [{ n: 1 }, { n: 2 }],
        meta: { page: 2, limit: 10, total: 42, totalPages: 5 },
      });
    });

    it('rejects limit above 100', async () => {
      const res = await http().get('/api/v1/test-foundation/paged?limit=500').expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      expect(res.body.error.details[0].field).toBe('limit');
    });
  });

  describe('error envelope', () => {
    it('returns field-level validation details, including nested fields', async () => {
      const res = await http()
        .post('/api/v1/test-foundation/things')
        .send({ email: 'not-an-email', quantity: 0, address: { city: 'x' } })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      const details = res.body.error.details as { field: string }[];
      const fields = details.map((d) => d.field);
      expect(fields).toEqual(expect.arrayContaining(['email', 'quantity', 'address.city']));
      expect(res.body.requestId).toEqual(expect.any(String));
    });

    it('rejects unknown properties (forbidNonWhitelisted)', async () => {
      const res = await http()
        .post('/api/v1/test-foundation/things')
        .send({ email: 'a@b.test', quantity: 1, address: { city: 'Cairo' }, role: 'ADMIN' })
        .expect(400);
      expect(res.body.error.details).toEqual([
        { field: 'role', message: 'property role should not exist' },
      ]);
    });

    it('maps AppError to its catalogue status and code', async () => {
      const res = await http().get('/api/v1/test-foundation/duplicate').expect(409);
      expect(res.body.error).toEqual({
        code: 'APPLICATION_DUPLICATE',
        message: 'You have already applied to this opportunity',
      });
    });

    it('hides internal error details behind INTERNAL_ERROR', async () => {
      const res = await http().get('/api/v1/test-foundation/crash').expect(500);
      expect(res.body.error).toEqual({
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on our side',
      });
      expect(JSON.stringify(res.body)).not.toContain('hunter2');
      expect(JSON.stringify(res.body)).not.toContain('at ');
    });

    it('returns MALFORMED_JSON for an invalid body', async () => {
      const res = await http()
        .post('/api/v1/test-foundation/things')
        .set('Content-Type', 'application/json')
        .send('{"email": ')
        .expect(400);
      expect(res.body.error.code).toBe('MALFORMED_JSON');
    });

    it('returns ROUTE_NOT_FOUND for unknown routes', async () => {
      const res = await http().get('/api/v1/does-not-exist').expect(404);
      expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    });
  });

  describe('request id', () => {
    it('generates one and returns it in the header and the error body', async () => {
      const res = await http().get('/api/v1/test-foundation/duplicate');
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
    });

    it('reuses a safe incoming X-Request-Id', async () => {
      const res = await http().get('/api/v1/test-foundation/object').set('X-Request-Id', 'abc-123');
      expect(res.headers['x-request-id']).toBe('abc-123');
    });

    it('replaces an unsafe incoming X-Request-Id', async () => {
      const res = await http()
        .get('/api/v1/test-foundation/object')
        .set('X-Request-Id', 'evil id {"injected":true}');
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  describe('seed (DATA_SOURCE=memory)', () => {
    it('loads the synthetic demo data at startup', () => {
      const db = app.get(InMemoryDatabase);
      expect(db.table(Tables.USERS).count()).toBe(SEED_ACCOUNTS.length);
      expect(db.table(Tables.COMPANIES).count()).toBe(2);
      expect(db.table(Tables.OPPORTUNITIES).count()).toBeGreaterThan(0);
    });
  });
});
