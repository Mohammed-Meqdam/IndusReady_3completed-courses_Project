import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid access token by default (secure by default).
 * Mark the few routes guests may use (login, register, health, public listings)
 * with @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
