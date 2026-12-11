import type { Company } from '@modules/companies/entities/company.entity';
import type { Opportunity } from '@modules/opportunities/entities/opportunity.entity';
import type { StudentProfile } from '@modules/students/entities/student-profile.entity';
import type { User } from '@modules/users/entities/user.entity';
import {
  AccountStatus,
  CompanyVerificationStatus,
  OpportunityStatus,
  OpportunityType,
  Role,
} from '@shared/constants';
import { CreateInput } from '@shared/interfaces';

/**
 * SYNTHETIC demo data: every person, company and email here is invented.
 * Never put real personal data in seeds. The `.test` domain is reserved and can
 * never receive mail.
 *
 * IDs are fixed so the frontend, Swagger examples and tests can rely on them.
 */
export const DEMO_PASSWORD = 'Demo@12345';

export const SeedIds = {
  adminUser: '00000000-0000-4000-8000-000000000001',
  studentUser1: '00000000-0000-4000-8000-000000000011',
  studentUser2: '00000000-0000-4000-8000-000000000012',
  studentUser3: '00000000-0000-4000-8000-000000000013',
  companyUserApproved: '00000000-0000-4000-8000-000000000021',
  companyUserPending: '00000000-0000-4000-8000-000000000022',
  companyApproved: '00000000-0000-4000-8000-000000000031',
  companyPending: '00000000-0000-4000-8000-000000000032',
  oppPublished1: '00000000-0000-4000-8000-000000000041',
  oppPublished2: '00000000-0000-4000-8000-000000000042',
  oppDraft: '00000000-0000-4000-8000-000000000043',
  oppExpired: '00000000-0000-4000-8000-000000000044',
  oppClosed: '00000000-0000-4000-8000-000000000045',
} as const;

export interface SeedAccount {
  id: string;
  email: string;
  role: Role;
  status: AccountStatus;
  note: string;
}

export const SEED_ACCOUNTS: SeedAccount[] = [
  {
    id: SeedIds.adminUser,
    email: 'admin@indusready.test',
    role: Role.ADMIN,
    status: AccountStatus.ACTIVE,
    note: 'Only way to get an admin (BR-09)',
  },
  {
    id: SeedIds.studentUser1,
    email: 'amina.student@indusready.test',
    role: Role.STUDENT,
    status: AccountStatus.ACTIVE,
    note: 'Software engineering student',
  },
  {
    id: SeedIds.studentUser2,
    email: 'omar.student@indusready.test',
    role: Role.STUDENT,
    status: AccountStatus.ACTIVE,
    note: 'Data science student',
  },
  {
    id: SeedIds.studentUser3,
    email: 'lina.student@indusready.test',
    role: Role.STUDENT,
    status: AccountStatus.SUSPENDED,
    note: 'SUSPENDED: for testing BR-08',
  },
  {
    id: SeedIds.companyUserApproved,
    email: 'hr@brightpath.test',
    role: Role.COMPANY,
    status: AccountStatus.ACTIVE,
    note: 'Brightpath Software (APPROVED)',
  },
  {
    id: SeedIds.companyUserPending,
    email: 'hr@orbit-robotics.test',
    role: Role.COMPANY,
    status: AccountStatus.ACTIVE,
    note: 'Orbit Robotics (PENDING verification)',
  },
];

export function buildSeedUsers(passwordHash: string): CreateInput<User>[] {
  return SEED_ACCOUNTS.map(({ id, email, role, status }) => ({
    id,
    email,
    role,
    status,
    passwordHash,
    lastLoginAt: null,
  }));
}

export const SEED_STUDENT_PROFILES: CreateInput<StudentProfile>[] = [
  {
    userId: SeedIds.studentUser1,
    firstName: 'Amina',
    lastName: 'Example',
    headline: 'Final-year software engineering student',
    focusDomain: 'Software Engineering',
    location: 'Cairo',
    graduationYear: 2027,
    institutionId: null,
  },
  {
    userId: SeedIds.studentUser2,
    firstName: 'Omar',
    lastName: 'Sample',
    headline: 'Data science enthusiast',
    focusDomain: 'Data Science',
    location: 'Alexandria',
    graduationYear: 2028,
    institutionId: null,
  },
  {
    userId: SeedIds.studentUser3,
    firstName: 'Lina',
    lastName: 'Placeholder',
    headline: null,
    focusDomain: 'Cybersecurity',
    location: null,
    graduationYear: 2027,
    institutionId: null,
  },
];

export const SEED_COMPANIES: CreateInput<Company>[] = [
  {
    id: SeedIds.companyApproved,
    ownerUserId: SeedIds.companyUserApproved,
    name: 'Brightpath Software',
    industry: 'Information Technology',
    description: 'A fictional software company used for demos.',
    website: 'https://brightpath.test',
    location: 'Cairo',
    verificationStatus: CompanyVerificationStatus.APPROVED,
    rejectionReason: null,
    verifiedAt: new Date('2026-01-15T10:00:00.000Z'),
    verifiedByUserId: SeedIds.adminUser,
  },
  {
    id: SeedIds.companyPending,
    ownerUserId: SeedIds.companyUserPending,
    name: 'Orbit Robotics',
    industry: 'Engineering',
    description: 'A fictional robotics start-up waiting for verification.',
    website: null,
    location: 'Giza',
    verificationStatus: CompanyVerificationStatus.PENDING,
    rejectionReason: null,
    verifiedAt: null,
    verifiedByUserId: null,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deadlines are relative to `now` so "future deadline" rules (BR-03) always demo correctly. */
export function buildSeedOpportunities(now: Date = new Date()): CreateInput<Opportunity>[] {
  const inDays = (days: number) => new Date(now.getTime() + days * DAY_MS);
  const base = {
    companyId: SeedIds.companyApproved,
    focusDomain: null,
    location: 'Cairo',
    isRemote: false,
  };

  return [
    {
      ...base,
      id: SeedIds.oppPublished1,
      title: 'Backend Developer Intern (Node.js)',
      description: 'Build REST APIs with NestJS and TypeScript alongside senior engineers.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.PUBLISHED,
      focusDomain: 'Software Engineering',
      deadline: inDays(30),
      tags: ['nodejs', 'typescript', 'rest'],
      publishedAt: inDays(-5),
    },
    {
      ...base,
      id: SeedIds.oppPublished2,
      title: 'Junior Data Analyst',
      description: 'Entry-level role analysing product data with SQL and Python.',
      type: OpportunityType.ENTRY_LEVEL_JOB,
      status: OpportunityStatus.PUBLISHED,
      focusDomain: 'Data Science',
      isRemote: true,
      location: null,
      deadline: inDays(45),
      tags: ['sql', 'python', 'analytics'],
      publishedAt: inDays(-2),
    },
    {
      ...base,
      id: SeedIds.oppDraft,
      title: 'Frontend Intern (React)',
      description: 'Draft listing, not visible to students yet.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.DRAFT,
      focusDomain: 'Software Engineering',
      deadline: inDays(60),
      tags: ['react', 'javascript'],
      publishedAt: null,
    },
    {
      ...base,
      id: SeedIds.oppExpired,
      title: 'QA Intern (deadline passed)',
      description: 'Published but past its deadline: applications must be refused (BR-03).',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.PUBLISHED,
      focusDomain: 'Software Engineering',
      deadline: inDays(-1),
      tags: ['testing'],
      publishedAt: inDays(-40),
    },
    {
      ...base,
      id: SeedIds.oppClosed,
      title: 'DevOps Intern (closed)',
      description: 'Closed listing kept for history.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.CLOSED,
      focusDomain: 'Cloud',
      deadline: inDays(10),
      tags: ['docker', 'ci'],
      publishedAt: inDays(-20),
    },
  ];
}
