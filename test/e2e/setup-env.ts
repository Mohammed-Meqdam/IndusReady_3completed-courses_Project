// Deterministic, non-secret values so e2e tests run the same locally and in CI
// (CI has no .env file). Real environment variables still win if already set.
const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  CORS_ORIGINS: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'test-access-secret-not-for-production',
  JWT_REFRESH_SECRET: 'test-refresh-secret-not-for-production',
  LOG_LEVEL: 'silent',
};

for (const [key, value] of Object.entries(testEnv)) {
  process.env[key] ??= value;
}
