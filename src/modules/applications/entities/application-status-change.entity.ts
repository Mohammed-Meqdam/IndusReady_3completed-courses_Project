import { ApplicationStatus } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

/** One row per status change (and one for the submission): the application's timeline. */
export interface ApplicationStatusChange extends BaseEntity {
  applicationId: string;
  /** null for the submission itself. */
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedByUserId: string;
  note: string | null;
}
