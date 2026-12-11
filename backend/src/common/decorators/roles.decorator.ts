import { SetMetadata } from '@nestjs/common';
import { Role } from '@shared/constants';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route (or a whole controller) to the given roles (BR-01).
 * Without @Roles, any authenticated, non-suspended user may call the route.
 *
 * @example @Roles(Role.ADMIN)
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
