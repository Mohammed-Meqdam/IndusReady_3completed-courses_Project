import { validateEnv } from './env.validation';

const validEnv = {
  CORS_ORIGINS: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'access-secret',
  JWT_REFRESH_SECRET: 'refresh-secret',
};

describe('validateEnv', () => {
  it('accepts a minimal valid environment and applies defaults', () => {
    const env = validateEnv({ ...validEnv });
    expect(env).toMatchObject({ PORT: 3000, DATA_SOURCE: 'memory', MAX_UPLOAD_MB: 5 });
  });

  it('refuses to start when required variables are missing, listing all of them', () => {
    expect(() => validateEnv({})).toThrow(/CORS_ORIGINS[\s\S]*JWT_ACCESS_SECRET/);
  });

  it('rejects placeholder or short secrets in production', () => {
    expect(() =>
      validateEnv({ ...validEnv, NODE_ENV: 'production', JWT_ACCESS_SECRET: 'change-me' }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects identical access and refresh secrets', () => {
    const same = 'x'.repeat(40);
    expect(() =>
      validateEnv({ ...validEnv, JWT_ACCESS_SECRET: same, JWT_REFRESH_SECRET: same }),
    ).toThrow(/JWT_REFRESH_SECRET/);
  });

  it('requires DATABASE_URL when DATA_SOURCE=prisma', () => {
    expect(() => validateEnv({ ...validEnv, DATA_SOURCE: 'prisma' })).toThrow(/DATABASE_URL/);
  });
});
