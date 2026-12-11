import { ERROR_CATALOG, ErrorCode } from './error-codes';

/** One field-level problem, e.g. { field: 'email', message: 'email must be an email' }. */
export interface ErrorDetail {
  field?: string;
  message: string;
}

/**
 * The single error type services throw. It carries a stable `code` from the
 * catalogue; the HTTP status comes from the catalogue too, so services never
 * think in HTTP terms. The global exception filter turns it into the
 * standard error envelope.
 *
 * @example throw new AppError('APPLICATION_DUPLICATE');
 * @example throw new AppError('NOT_FOUND', 'Opportunity not found');
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: ErrorDetail[];

  constructor(code: ErrorCode, message?: string, details?: ErrorDetail[]) {
    super(message ?? ERROR_CATALOG[code].message);
    this.name = 'AppError';
    this.code = code;
    this.status = ERROR_CATALOG[code].status;
    this.details = details;
  }

  static notFound(resource: string): AppError {
    return new AppError('NOT_FOUND', `${resource} not found`);
  }
}
