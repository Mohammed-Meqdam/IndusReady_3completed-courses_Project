import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AppError } from '../errors/app-error';

/**
 * BR-01: enforces @Roles(). Runs after the authentication guards, so `request.user`
 * is already loaded. Ownership ("is this MY listing?") is NOT checked here: that
 * needs the resource, so it lives in each module's policies (BR-05, BR-07).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (!required?.length) return true;

    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) throw new AppError('UNAUTHENTICATED');
    if (!required.includes(user.role)) throw new AppError('ROLE_NOT_ALLOWED');
    return true;
  }
}
