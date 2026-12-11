import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { PaginatedResult } from '../dto/pagination.dto';

export interface SuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: unknown;
}

/**
 * Wraps every successful JSON response in `{ success: true, data, meta? }` so
 * controllers just return plain DTOs (or a PaginatedResult) and the frontend
 * always gets the same shape. File downloads (StreamableFile) and empty
 * responses (204) pass through untouched.
 */
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((body: unknown) => {
        if (body instanceof StreamableFile || body === undefined) return body;
        if (body instanceof PaginatedResult) {
          return {
            success: true,
            data: body.items,
            meta: body.meta,
          } satisfies SuccessEnvelope<unknown>;
        }
        return { success: true, data: body ?? null } satisfies SuccessEnvelope<unknown>;
      }),
    );
  }
}
