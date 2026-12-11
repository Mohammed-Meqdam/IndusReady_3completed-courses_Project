import { AppError } from '@common/errors';
import { Role, TransitionMap } from '@shared/constants';

/** True when `role` may move an entity from `from` to `to` according to `map`. */
export function canTransition<S extends string>(
  map: TransitionMap<S>,
  from: S,
  to: S,
  role: Role,
): boolean {
  return map[from]?.[to]?.includes(role) ?? false;
}

/** Statuses `role` can move to from `from` (useful for showing the allowed actions). */
export function allowedTransitions<S extends string>(
  map: TransitionMap<S>,
  from: S,
  role: Role,
): S[] {
  const targets = (map[from] ?? {}) as Partial<Record<S, readonly Role[]>>;
  return (Object.keys(targets) as S[]).filter((to) => targets[to]?.includes(role));
}

/**
 * Throws INVALID_STATUS_TRANSITION (422) unless the change is allowed.
 * Call it in a service before every status change.
 */
export function assertTransition<S extends string>(
  map: TransitionMap<S>,
  from: S,
  to: S,
  role: Role,
  entity: string,
): void {
  if (!canTransition(map, from, to, role)) {
    throw new AppError(
      'INVALID_STATUS_TRANSITION',
      `${entity} cannot move from ${from} to ${to} as ${role}`,
      [
        {
          field: 'status',
          message: `Allowed: ${allowedTransitions(map, from, role).join(', ') || 'none'}`,
        },
      ],
    );
  }
}
