import { ApplicationStatus } from './statuses';

export const APPLICATION_LIMITS = {
  coverLetterMax: 5000,
  /** Note a company adds to a status change; shown to the student. */
  noteMax: 500,
} as const;

/** An application in one of these still counts: it blocks re-applying and shares the profile. */
export const ACTIVE_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  ApplicationStatus.SUBMITTED,
  ApplicationStatus.UNDER_REVIEW,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.SELECTED,
];
