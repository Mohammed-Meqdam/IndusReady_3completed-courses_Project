import { SetMetadata } from '@nestjs/common';

export const AUTH_RATE_LIMIT_KEY = 'authRateLimit';

/**
 * Applies the stricter "auth" throttler (THROTTLE_AUTH_LIMIT per THROTTLE_AUTH_TTL)
 * on top of the default one: brute-force protection for login/register/refresh.
 */
export const AuthRateLimit = () => SetMetadata(AUTH_RATE_LIMIT_KEY, true);
