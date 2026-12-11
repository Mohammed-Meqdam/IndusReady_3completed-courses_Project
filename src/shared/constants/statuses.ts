import { ValueOf } from './enum.util';

export const AccountStatus = {
  ACTIVE: 'ACTIVE',
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
  /** Blocked from every authenticated function (BR-08). */
  SUSPENDED: 'SUSPENDED',
} as const;
export type AccountStatus = ValueOf<typeof AccountStatus>;

export const CompanyVerificationStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type CompanyVerificationStatus = ValueOf<typeof CompanyVerificationStatus>;

export const OpportunityType = {
  INTERNSHIP: 'INTERNSHIP',
  ENTRY_LEVEL_JOB: 'ENTRY_LEVEL_JOB',
} as const;
export type OpportunityType = ValueOf<typeof OpportunityType>;

export const OpportunityStatus = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  PUBLISHED: 'PUBLISHED',
  CLOSED: 'CLOSED',
  REJECTED: 'REJECTED',
} as const;
export type OpportunityStatus = ValueOf<typeof OpportunityStatus>;

export const ApplicationStatus = {
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  SHORTLISTED: 'SHORTLISTED',
  REJECTED: 'REJECTED',
  SELECTED: 'SELECTED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type ApplicationStatus = ValueOf<typeof ApplicationStatus>;

export const DocumentType = {
  CV: 'CV',
  CERTIFICATE: 'CERTIFICATE',
  SUPPORTING: 'SUPPORTING',
  PROFILE_PHOTO: 'PROFILE_PHOTO',
} as const;
export type DocumentType = ValueOf<typeof DocumentType>;

export const ReportStatus = {
  OPEN: 'OPEN',
  UNDER_REVIEW: 'UNDER_REVIEW',
  RESOLVED: 'RESOLVED',
  REJECTED: 'REJECTED',
} as const;
export type ReportStatus = ValueOf<typeof ReportStatus>;
