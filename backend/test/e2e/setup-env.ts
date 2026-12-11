import { tmpdir } from 'node:os';
import path from 'node:path';

// Deterministic, non-secret values so e2e tests run the same locally and in CI
// (CI has no .env file). Real environment variables still win if already set.
const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  CORS_ORIGINS: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'test-access-secret-not-for-production',
  JWT_REFRESH_SECRET: 'test-refresh-secret-not-for-production',
  LOG_LEVEL: 'silent',
  // e2e suites log in many times from one IP; the auth limit is tested separately.
  THROTTLE_AUTH_LIMIT: '1000',
  THROTTLE_LIMIT: '10000',
  // Uploaded test files go to the OS temp folder, not the project's uploads/.
  UPLOAD_DIR: path.join(tmpdir(), 'indusready-e2e-uploads'),
  MAX_UPLOAD_MB: '1',
};

for (const [key, value] of Object.entries(testEnv)) {
  process.env[key] ??= value;
}
