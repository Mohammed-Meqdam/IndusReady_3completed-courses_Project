import { BaseEntity } from '@shared/interfaces';

/**
 * One issued refresh token. `id` is the token's `jti` claim. Every rotation creates
 * a new session in the same `familyId` (one family = one login on one device) and
 * revokes the previous one. Presenting a revoked token again means it was copied
 * (stolen), so the whole family is revoked (refresh-token reuse detection).
 */
export interface RefreshSession extends BaseEntity {
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  /** Session that replaced this one on rotation (for tracing reuse). */
  replacedById: string | null;
}
