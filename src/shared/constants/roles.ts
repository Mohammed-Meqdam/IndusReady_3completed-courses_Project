import { ValueOf } from './enum.util';

export const Role = {
  STUDENT: 'STUDENT',
  COMPANY: 'COMPANY',
  /** Never created through public registration (BR-09). */
  ADMIN: 'ADMIN',
} as const;
export type Role = ValueOf<typeof Role>;

/** Roles a visitor may choose when registering (BR-09: never ADMIN). */
export const SELF_REGISTRATION_ROLES = [Role.STUDENT, Role.COMPANY] as const;
