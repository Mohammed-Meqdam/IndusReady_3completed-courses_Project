import { ValidationError } from '@nestjs/common';
import { AppError, ErrorDetail } from '../errors/app-error';

/**
 * Flattens class-validator errors (including nested objects/arrays) into
 * `[{ field: 'address.city', message: '...' }]` and wraps them in
 * VALIDATION_FAILED, so the frontend can show each message next to its field.
 */
export function validationExceptionFactory(errors: ValidationError[]): AppError {
  return new AppError('VALIDATION_FAILED', undefined, flatten(errors));
}

function flatten(errors: ValidationError[], parent?: string): ErrorDetail[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...flatten(error.children ?? [], field)];
  });
}
