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
    accessExpiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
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
  };
}

export default (): AppConfig => {
  const env = process.env;
  const nodeEnv = (env.NODE_ENV ?? 'development') as AppConfig['app']['nodeEnv'];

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
      accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN ?? '15m',
      refreshSecret: env.JWT_REFRESH_SECRET ?? '',
      refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN ?? '7d',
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
    },
  };
};
