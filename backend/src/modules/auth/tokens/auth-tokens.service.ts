import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AppError } from '@common/errors';
import { AppConfig } from '@config/configuration';
import { Role } from '@shared/constants';
import { RefreshSession } from '../entities/refresh-session.entity';
import {
  REFRESH_SESSIONS_REPOSITORY,
  type RefreshSessionsRepository,
} from '../repositories/refresh-sessions.repository';

const ISSUER = 'indusready';
const ALGORITHM = 'HS256';

/** Claims of the access token. Kept minimal: it is readable by anyone holding it. */
export interface AccessTokenClaims {
  sub: string;
  role: Role;
  typ: 'access';
}

interface RefreshTokenClaims {
  sub: string;
  jti: string;
  fam: string;
  typ: 'refresh';
}

export interface IssuedAccessToken {
  accessToken: string;
  expiresIn: number;
}

/**
 * Creates and checks tokens. Access and refresh tokens use DIFFERENT secrets and a
 * `typ` claim, so one can never be used as the other. The algorithm is pinned to
 * HS256 on verification (blocks "alg: none" style attacks).
 */
@Injectable()
export class AuthTokensService {
  private readonly cfg: AppConfig['jwt'];

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService<AppConfig, true>,
    @Inject(REFRESH_SESSIONS_REPOSITORY) private readonly sessions: RefreshSessionsRepository,
  ) {
    this.cfg = config.get('jwt', { infer: true });
  }

  get refreshTtlSeconds(): number {
    return this.cfg.refreshTtlSeconds;
  }

  async issueAccessToken(user: { id: string; role: Role }): Promise<IssuedAccessToken> {
    const claims: AccessTokenClaims = { sub: user.id, role: user.role, typ: 'access' };
    const accessToken = await this.jwt.signAsync(claims, {
      secret: this.cfg.accessSecret,
      expiresIn: this.cfg.accessTtlSeconds,
      algorithm: ALGORITHM,
      issuer: ISSUER,
    });
    return { accessToken, expiresIn: this.cfg.accessTtlSeconds };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    const claims = await this.verify<AccessTokenClaims>(token, this.cfg.accessSecret);
    if (claims.typ !== 'access') throw new AppError('TOKEN_INVALID');
    return claims;
  }

  /** New login: a new session family and its first refresh token. */
  startSession(userId: string): Promise<string> {
    return this.createSession(userId, randomUUID());
  }

  /**
   * Validates a refresh token against its stored session. A token whose session
   * was already revoked is a REUSED token: the whole family is revoked.
   */
  async validateRefreshToken(token: string): Promise<RefreshSession> {
    const claims = await this.verify<RefreshTokenClaims>(token, this.cfg.refreshSecret);
    if (claims.typ !== 'refresh') throw new AppError('TOKEN_INVALID');

    const session = await this.sessions.findById(claims.jti);
    if (!session || session.userId !== claims.sub || session.expiresAt <= new Date()) {
      throw new AppError('TOKEN_INVALID');
    }
    if (session.revokedAt) {
      await this.sessions.revokeFamily(session.familyId);
      throw new AppError('TOKEN_INVALID', 'Refresh token was already used; please log in again');
    }
    return session;
  }

  /** Replaces a valid session with a new one in the same family. Returns the new token. */
  async rotate(session: RefreshSession): Promise<string> {
    const newId = randomUUID();
    await this.sessions.revoke(session.id, newId);
    return this.createSession(session.userId, session.familyId, newId);
  }

  revokeFamily(familyId: string): Promise<void> {
    return this.sessions.revokeFamily(familyId);
  }

  revokeAllForUser(userId: string): Promise<void> {
    return this.sessions.revokeAllForUser(userId);
  }

  private async createSession(userId: string, familyId: string, id: string = randomUUID()) {
    const expiresAt = new Date(Date.now() + this.cfg.refreshTtlSeconds * 1000);
    await this.sessions.create({
      id,
      userId,
      familyId,
      expiresAt,
      revokedAt: null,
      replacedById: null,
    });
    const claims: RefreshTokenClaims = { sub: userId, jti: id, fam: familyId, typ: 'refresh' };
    return this.jwt.signAsync(claims, {
      secret: this.cfg.refreshSecret,
      expiresIn: this.cfg.refreshTtlSeconds,
      algorithm: ALGORITHM,
      issuer: ISSUER,
    });
  }

  private async verify<T extends object>(token: string, secret: string): Promise<T> {
    try {
      return await this.jwt.verifyAsync<T>(token, {
        secret,
        algorithms: [ALGORITHM],
        issuer: ISSUER,
      });
    } catch {
      // Expired, bad signature, malformed: the client handles all of them the same way.
      throw new AppError('TOKEN_INVALID');
    }
  }
}
