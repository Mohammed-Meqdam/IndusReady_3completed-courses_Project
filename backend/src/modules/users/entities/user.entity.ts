import { AccountStatus, Role } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/** Account core shared by every role. Profile data lives in role-specific entities. */
export interface User extends BaseEntity {
  /** Stored lower-cased; unique (case-insensitive). */
  email: string;
  /** argon2id hash, never the password itself and never returned by the API. */
  passwordHash: string;
  role: Role;
  status: AccountStatus;
  lastLoginAt: Date | null;
}
