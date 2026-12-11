import { BaseEntity } from '@shared/interfaces';

export interface Achievement extends BaseEntity {
  studentUserId: string;
  title: string;
  issuer: string | null;
  description: string | null;
  /** Calendar date 'YYYY-MM-DD' (a DATE column: no time zone surprises). */
  achievedOn: string;
}
