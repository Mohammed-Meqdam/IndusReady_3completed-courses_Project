import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AppError, ErrorDetail } from '../errors/app-error';
import { ERROR_CATALOG, ErrorCode } from '../errors/error-codes';

interface NormalizedError {
  status: number;
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

/** Fallback code for framework exceptions that don't carry one of ours. */
const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHENTICATED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'FILE_TYPE_NOT_ALLOWED',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'BUSINESS_RULE_VIOLATION',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

/**
 * Turns EVERY error into the standard error envelope:
 * `{ success: false, error: { code, message, details? }, requestId }`.
 *
 * - AppError (thrown by our services) -> its own code and status.
 * - Nest/Express HTTP errors -> a catalogue code chosen by status.
 * - Anything else is a bug: 500 INTERNAL_ERROR with a generic message. The real
 *   error and stack go to the log (with the request id), never to the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string | number }>();
    const res = http.getResponse<Response>();

    const error = this.normalize(exception, req);
    const requestId = req.id !== undefined ? String(req.id) : undefined;

    if (error.status >= 500) {
      this.logger.error(
        { err: exception, requestId, method: req.method, url: req.originalUrl },
        'Unhandled error',
      );
    }

    if (res.headersSent) return;
    res.status(error.status).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details?.length ? { details: error.details } : {}),
      },
      requestId,
    });
  }

  private normalize(exception: unknown, req: Request): NormalizedError {
    if (exception instanceof AppError) {
      return {
        status: exception.status,
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    if (exception instanceof ThrottlerException) {
      return this.fromCode('RATE_LIMITED');
    }

    // Nest's router throws NotFoundException("Cannot GET /x") for unknown routes.
    if (exception instanceof NotFoundException && this.isUnknownRoute(exception, req)) {
      return this.fromCode('ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
    }

    // Nest wraps body-parser failures in an HttpException and keeps the original as `cause`.
    if (this.isParserError(exception, 'entity.parse.failed'))
      return this.fromCode('MALFORMED_JSON');
    if (this.isParserError(exception, 'entity.too.large'))
      return this.fromCode('PAYLOAD_TOO_LARGE');
    // Nest wraps multer errors the same way; the upload size limit gets its own code.
    if ((exception as { cause?: { code?: unknown } } | null)?.cause?.code === 'LIMIT_FILE_SIZE')
      return this.fromCode('FILE_TOO_LARGE');

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code = CODE_BY_STATUS[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
      // Framework messages for 4xx are safe and useful; 5xx messages may leak internals.
      const message = status >= 500 ? ERROR_CATALOG[code].message : exception.message;
      return { status, code, message };
    }

    return this.fromCode('INTERNAL_ERROR');
  }

  /** body-parser errors carry a `type`, either directly or as the `cause` of a Nest exception. */
  private isParserError(exception: unknown, type: string): boolean {
    const err = exception as { type?: unknown; cause?: { type?: unknown } } | null;
    return err?.type === type || err?.cause?.type === type;
  }

  private fromCode(code: ErrorCode, message?: string): NormalizedError {
    return {
      status: ERROR_CATALOG[code].status,
      code,
      message: message ?? ERROR_CATALOG[code].message,
    };
  }

  private isUnknownRoute(exception: NotFoundException, req: Request): boolean {
    return exception.message === `Cannot ${req.method} ${req.originalUrl.split('?')[0]}`;
  }
}
