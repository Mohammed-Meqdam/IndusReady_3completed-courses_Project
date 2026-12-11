import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus, Role } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

function contextFor(
  user: AuthUser | undefined,
  metadata: Record<string, unknown>,
): ExecutionContext {
  const handler = () => undefined;
  for (const [key, value] of Object.entries(metadata)) Reflect.defineMetadata(key, value, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

const student: AuthUser = {
  id: 'u1',
  email: 's@x.test',
  role: Role.STUDENT,
  status: AccountStatus.ACTIVE,
};
const admin: AuthUser = { ...student, id: 'u2', role: Role.ADMIN };

describe('RolesGuard (BR-01)', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows any authenticated user when no @Roles is set', () => {
    expect(guard.canActivate(contextFor(student, {}))).toBe(true);
  });

  it('allows a user whose role is listed', () => {
    expect(guard.canActivate(contextFor(admin, { [ROLES_KEY]: [Role.ADMIN] }))).toBe(true);
  });

  it('rejects a user whose role is not listed with ROLE_NOT_ALLOWED (403)', () => {
    expect(() => guard.canActivate(contextFor(student, { [ROLES_KEY]: [Role.ADMIN] }))).toThrow(
      expect.objectContaining({ code: 'ROLE_NOT_ALLOWED', status: 403 }),
    );
  });

  it('skips public routes', () => {
    const ctx = contextFor(undefined, { [IS_PUBLIC_KEY]: true, [ROLES_KEY]: [Role.ADMIN] });
    expect(guard.canActivate(ctx)).toBe(true);
  });
});
