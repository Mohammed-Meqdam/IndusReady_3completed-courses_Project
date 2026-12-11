import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/api-response.dto';
import { PaginationMetaDto } from '../dto/pagination.dto';
import { ERROR_CATALOG, ErrorCode } from '../errors/error-codes';

/**
 * Swagger helpers so the docs show the REAL wire format (wrapped in the envelope)
 * rather than the bare DTO a controller returns. Use them instead of @ApiOkResponse.
 */

interface EnvelopeOptions {
  status?: HttpStatus;
  description?: string;
  isArray?: boolean;
}

/** `{ success: true, data: <model> }` */
export function ApiEnvelopeResponse(model: Type<unknown>, options: EnvelopeOptions = {}) {
  const { status = HttpStatus.OK, description, isArray = false } = options;
  const data = isArray
    ? { type: 'array', items: { $ref: getSchemaPath(model) } }
    : { $ref: getSchemaPath(model) };

  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      description,
      schema: {
        type: 'object',
        required: ['success', 'data'],
        properties: { success: { type: 'boolean', example: true }, data },
      },
    }),
  );
}

/** `{ success: true, data: <model>[], meta: { page, limit, total, totalPages } }` */
export function ApiPaginatedResponse(model: Type<unknown>, description?: string) {
  return applyDecorators(
    ApiExtraModels(model, PaginationMetaDto),
    ApiResponse({
      status: HttpStatus.OK,
      description,
      schema: {
        type: 'object',
        required: ['success', 'data', 'meta'],
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          meta: { $ref: getSchemaPath(PaginationMetaDto) },
        },
      },
    }),
  );
}

/**
 * Documents the error responses an endpoint can return, grouped by HTTP status,
 * listing the possible `error.code` values for each.
 *
 * @example @ApiErrorResponses('VALIDATION_FAILED', 'EMAIL_ALREADY_REGISTERED')
 */
export function ApiErrorResponses(...codes: ErrorCode[]) {
  const byStatus = new Map<number, ErrorCode[]>();
  for (const code of codes) {
    const status = ERROR_CATALOG[code].status;
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }

  return applyDecorators(
    ApiExtraModels(ErrorResponseDto),
    ...[...byStatus.entries()].map(([status, list]) =>
      ApiResponse({
        status,
        description: `error.code: ${list.join(' | ')}`,
        schema: { $ref: getSchemaPath(ErrorResponseDto) },
      }),
    ),
  );
}
