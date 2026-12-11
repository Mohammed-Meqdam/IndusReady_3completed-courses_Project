import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '@common/decorators/public.decorator';
import { AppError } from '@common/errors';
import { AccessTokenClaims, AuthTokensService } from '../tokens/auth-tokens.service';

export type RequestWithAuth = Request & { auth?: AccessTokenClaims };

/**
 * Global guard #1: every route needs a valid access token unless it is @Public().
 * It only checks the token; AccountActiveGuard then loads the account.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: AuthTokensService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError('UNAUTHENTICATED');

    req.auth = await this.tokens.verifyAccessToken(token);
    return true;
  }
}
