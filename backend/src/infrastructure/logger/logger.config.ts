import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import { AppConfig } from '@config/configuration';

/** Incoming X-Request-Id values are reused only if they look safe (prevents log injection). */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

export const REQUEST_ID_HEADER = 'X-Request-Id';

/**
 * pino-http setup: one structured JSON line per request, every line tagged with
 * the request id, which is also returned in the X-Request-Id response header and
 * in error envelopes, so a frontend bug report leads straight to the logs.
 */
export function buildLoggerParams(app: AppConfig['app']): Params {
  return {
    pinoHttp: {
      level: app.logLevel,
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader(REQUEST_ID_HEADER, id);
        return id;
      },
      // 5xx = error, 4xx = warn, rest = info: the log level mirrors severity.
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      // Health checks hit every few seconds in production; logging them is noise.
      autoLogging: { ignore: (req) => req.url?.endsWith('/health') ?? false },
      // Log only what is useful; never credentials (BR: no passwords/tokens in logs).
      serializers: {
        req: (req: { id: string; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
      transport:
        app.nodeEnv === 'development'
          ? { target: 'pino-pretty', options: { singleLine: true, colorize: true } }
          : undefined,
    },
  };
}
