import { HttpStatus } from '@nestjs/common';

/**
 * Error-code catalogue: the stable `error.code` strings the frontend relies on
 * (and translates; that is how i18n works without the backend sending
 * localized text). Never rename or reuse a code: add a new one instead.
 * Documented for the frontend in docs/api-conventions.md.
 */
export const ERROR_CATALOG = {
  // --- Generic -------------------------------------------------------------
  VALIDATION_FAILED: { status: HttpStatus.BAD_REQUEST, message: 'Request validation failed' },
  BAD_REQUEST: { status: HttpStatus.BAD_REQUEST, message: 'Bad request' },
  MALFORMED_JSON: { status: HttpStatus.BAD_REQUEST, message: 'Request body is not valid JSON' },
  UNAUTHENTICATED: { status: HttpStatus.UNAUTHORIZED, message: 'Authentication required' },
  FORBIDDEN: { status: HttpStatus.FORBIDDEN, message: 'You are not allowed to do this' },
  NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'Resource not found' },
  ROUTE_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'Route not found' },
  CONFLICT: { status: HttpStatus.CONFLICT, message: 'Conflict with the current state' },
  BUSINESS_RULE_VIOLATION: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'The request breaks a business rule',
  },
  PAYLOAD_TOO_LARGE: { status: HttpStatus.PAYLOAD_TOO_LARGE, message: 'Request is too large' },
  RATE_LIMITED: { status: HttpStatus.TOO_MANY_REQUESTS, message: 'Too many requests' },
  INTERNAL_ERROR: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Something went wrong on our side',
  },
  SERVICE_UNAVAILABLE: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Service temporarily unavailable',
  },

  // --- Auth & accounts (Phase 3) --------------------------------------------
  INVALID_CREDENTIALS: { status: HttpStatus.UNAUTHORIZED, message: 'Email or password is wrong' },
  TOKEN_INVALID: { status: HttpStatus.UNAUTHORIZED, message: 'Token is invalid or expired' },
  EMAIL_ALREADY_REGISTERED: {
    status: HttpStatus.CONFLICT,
    message: 'An account with this email already exists',
  },
  ACCOUNT_SUSPENDED: { status: HttpStatus.FORBIDDEN, message: 'This account is suspended' },
  ROLE_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    message: 'Your role cannot use this function',
  },
  NOT_RESOURCE_OWNER: {
    status: HttpStatus.FORBIDDEN,
    message: 'You can only manage your own resources',
  },

  // --- Status machines -------------------------------------------------------
  INVALID_STATUS_TRANSITION: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'This status change is not allowed',
  },

  // --- Companies & opportunities (Phases 4-5) --------------------------------
  COMPANY_NOT_APPROVED: {
    status: HttpStatus.FORBIDDEN,
    message: 'Your company must be approved before publishing',
  },
  OPPORTUNITY_NOT_OPEN: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'This opportunity is not accepting applications',
  },

  // --- Applications (Phase 6) -----------------------------------------------
  APPLICATION_DUPLICATE: {
    status: HttpStatus.CONFLICT,
    message: 'You have already applied to this opportunity',
  },

  // --- Files (Phase 4) ------------------------------------------------------
  FILE_TOO_LARGE: { status: HttpStatus.PAYLOAD_TOO_LARGE, message: 'File is too large' },
  FILE_TYPE_NOT_ALLOWED: {
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    message: 'This file type is not allowed',
  },
  DOCUMENT_IN_USE: {
    status: HttpStatus.CONFLICT,
    message: 'This document is attached to an active application and cannot be deleted',
  },
} as const satisfies Record<string, { status: HttpStatus; message: string }>;

export type ErrorCode = keyof typeof ERROR_CATALOG;

/** All codes, e.g. for the Swagger enum on ErrorResponseDto. */
export const ERROR_CODES = Object.keys(ERROR_CATALOG) as ErrorCode[];
