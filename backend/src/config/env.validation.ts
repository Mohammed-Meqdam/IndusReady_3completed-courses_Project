import Joi from 'joi';

/**
 * Validates process.env at startup. If anything required is missing or malformed,
 * ConfigModule throws and the app refuses to start ("fail fast"), which is far
 * easier to debug than a crash on the first request that needs the value.
 */
const isProduction = Joi.ref('NODE_ENV');

// Durations like 30s, 15m, 12h, 7d (parsed by common/utils/duration.ts).
const duration = Joi.string().pattern(/^\d+[smhd]$/, 'duration like 15m or 7d');

// In production, secrets must be long and must not be the template placeholders.
const jwtSecret = Joi.string()
  .required()
  .when(isProduction, {
    is: 'production',
    then: Joi.string().min(32).invalid('change-me', 'change-me-too'),
  });

export const envValidationSchema = Joi.object({
  // App
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),
  API_PREFIX: Joi.string().default('api'),
  API_VERSION: Joi.string().pattern(/^\d+$/).default('1'),
  CORS_ORIGINS: Joi.string().required(),

  // Auth
  JWT_ACCESS_SECRET: jwtSecret,
  JWT_ACCESS_EXPIRES_IN: duration.default('15m'),
  JWT_REFRESH_SECRET: jwtSecret.invalid(Joi.ref('JWT_ACCESS_SECRET')),
  JWT_REFRESH_EXPIRES_IN: duration.default('7d'),
  // strict: cookie only sent same-site (frontend and API on the same site).
  // none: cross-site deployments (forces the Secure flag).
  AUTH_COOKIE_SAMESITE: Joi.string().valid('strict', 'lax', 'none').default('strict'),

  // Data
  DATA_SOURCE: Joi.string().valid('memory', 'prisma').default('memory'),
  DATABASE_URL: Joi.string().allow('').when('DATA_SOURCE', {
    is: 'prisma',
    then: Joi.string().uri().required(),
  }),

  // Storage
  STORAGE_DRIVER: Joi.string().valid('local').default('local'),
  UPLOAD_DIR: Joi.string().default('./uploads'),
  MAX_UPLOAD_MB: Joi.number().positive().max(50).default(5),

  // Mail
  MAIL_DRIVER: Joi.string().valid('console').default('console'),

  // Rate limiting
  THROTTLE_TTL: Joi.number().integer().positive().default(60),
  THROTTLE_LIMIT: Joi.number().integer().positive().default(100),
  THROTTLE_AUTH_TTL: Joi.number().integer().positive().default(60),
  THROTTLE_AUTH_LIMIT: Joi.number().integer().positive().default(10),

  // Logging
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),
});

/**
 * Used as ConfigModule's `validate` hook. Reports every invalid variable at once
 * (abortEarly: false) and ignores unrelated OS variables (allowUnknown).
 * The returned object (with defaults applied) is what ConfigService serves.
 */
export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const result: Joi.ValidationResult<Record<string, unknown>> = envValidationSchema.validate(env, {
    abortEarly: false,
    allowUnknown: true,
  });
  if (result.error) {
    const problems = result.error.details.map((d) => `  - ${d.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.value;
}
