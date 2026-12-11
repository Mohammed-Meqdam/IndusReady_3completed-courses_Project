import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@common/decorators/public.decorator';
import { AppError } from '@common/errors';
import { UsersService } from '@modules/users/users.service';
import { AccountStatus } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import type { RequestWithAuth } from './jwt-auth.guard';

/**
 * Global guard #2 (BR-08): loads the account on every authenticated request and
 * blocks suspended ones, so a suspension takes effect immediately rather than when
 * the access token expires. It also takes the role from the stored account, not
 * from the token, so role changes apply at once. Result: `request.user`.
 */
@Injectable()
export class AccountActiveGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<RequestWithAuth & { user?: AuthUser }>();
    if (!req.auth) throw new AppError('UNAUTHENTICATED');

    const user = await this.users.findById(req.auth.sub);
    if (!user) throw new AppError('TOKEN_INVALID'); // account deleted since the token was issued
    if (user.status === AccountStatus.SUSPENDED) throw new AppError('ACCOUNT_SUSPENDED');

    req.user = { id: user.id, email: user.email, role: user.role, status: user.status };
    return true;
  }
}
