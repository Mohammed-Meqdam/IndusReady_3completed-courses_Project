import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '@shared/interfaces';
import { AppError } from '../errors/app-error';

/**
 * Injects the authenticated user into a controller method.
 * @example me(@CurrentUser() user: AuthUser)
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    // Only reachable if a @Public() route asks for the user: a programming error.
    if (!user) throw new AppError('UNAUTHENTICATED');
    return user;
  },
);
