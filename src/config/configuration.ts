import { durationToSeconds } from '../common/utils/duration';

/**
 * Typed configuration, grouped by concern. Read it with
 * `configService.get('jwt', { infer: true })` instead of raw process.env,
 * so a renamed variable is a compile error rather than a silent `undefined`.
 * Values are already validated by env.validation.ts when this runs.
 */
export interface AppConfig {
  app: {
    nodeEnv: 'development' | 'test' | 'production';
    isProduction: boolean;
    port: number;
    apiPrefix: string;
    apiVersion: string;
    corsOrigins: string[];
    logLevel: string;
  };
  jwt: {
    accessSecret: string;
    accessTtlSeconds: number;
    refreshSecret: string;
    refreshTtlSeconds: number;
  };
  authCookie: {
    name: string;
    path: string;
    sameSite: 'strict' | 'lax' | 'none';
    secure: boolean;
  };
  data: {
    source: 'memory' | 'prisma';
    databaseUrl: string;
  };
  storage: {
    driver: 'local';
    uploadDir: string;
    maxUploadBytes: number;
  };
  mail: {
    driver: 'console';
  };
  throttle: {
    ttlMs: number;
    limit: number;
    authTtlMs: number;
    authLimit: number;
  };
}

export default (): AppConfig => {
  const env = process.env;
  const nodeEnv = (env.NODE_ENV ?? 'development') as AppConfig['app']['nodeEnv'];
  const sameSite = (env.AUTH_COOKIE_SAMESITE ?? 'strict') as AppConfig['authCookie']['sameSite'];

  return {
    app: {
      nodeEnv,
      isProduction: nodeEnv === 'production',
      port: Number(env.PORT ?? 3000),
      apiPrefix: env.API_PREFIX ?? 'api',
      apiVersion: env.API_VERSION ?? '1',
      corsOrigins: (env.CORS_ORIGINS ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
      logLevel: env.LOG_LEVEL ?? 'info',
    },
    jwt: {
      accessSecret: env.JWT_ACCESS_SECRET ?? '',
      accessTtlSeconds: durationToSeconds(env.JWT_ACCESS_EXPIRES_IN ?? '15m'),
      refreshSecret: env.JWT_REFRESH_SECRET ?? '',
      refreshTtlSeconds: durationToSeconds(env.JWT_REFRESH_EXPIRES_IN ?? '7d'),
    },
    authCookie: {
      name: 'refresh_token',
      // Only sent to the auth endpoints, never with ordinary API calls.
      path: `/${env.API_PREFIX ?? 'api'}/v${env.API_VERSION ?? '1'}/auth`,
      sameSite: sameSite,
      // Browsers require Secure for SameSite=None; always Secure in production.
      secure: nodeEnv === 'production' || sameSite === 'none',
    },
    data: {
      source: (env.DATA_SOURCE ?? 'memory') as AppConfig['data']['source'],
      databaseUrl: env.DATABASE_URL ?? '',
    },
    storage: {
      driver: 'local',
      uploadDir: env.UPLOAD_DIR ?? './uploads',
      maxUploadBytes: Number(env.MAX_UPLOAD_MB ?? 5) * 1024 * 1024,
    },
    mail: {
      driver: 'console',
    },
    throttle: {
      // @nestjs/throttler v6 expects milliseconds; the env var is in seconds for readability.
      ttlMs: Number(env.THROTTLE_TTL ?? 60) * 1000,
      limit: Number(env.THROTTLE_LIMIT ?? 100),
      authTtlMs: Number(env.THROTTLE_AUTH_TTL ?? 60) * 1000,
      authLimit: Number(env.THROTTLE_AUTH_LIMIT ?? 10),
    },
  };
};
