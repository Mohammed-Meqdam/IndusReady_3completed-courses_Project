import type { CompanyMember } from '@modules/companies/entities/company-member.entity';
import type { Category } from '@modules/categories/entities/category.entity';
import type { Company } from '@modules/companies/entities/company.entity';
import type { Opportunity } from '@modules/opportunities/entities/opportunity.entity';
import type { SavedOpportunity } from '@modules/opportunities/entities/saved-opportunity.entity';
import type { ApplicationStatusChange } from '@modules/applications/entities/application-status-change.entity';
import type { Application } from '@modules/applications/entities/application.entity';
import type { Notification } from '@modules/notifications/entities/notification.entity';
import type { Report } from '@modules/reports/entities/report.entity';
import type { Achievement } from '@modules/students/entities/achievement.entity';
import type { StudentProfile } from '@modules/students/entities/student-profile.entity';
import type { StudentSkill } from '@modules/students/entities/student-skill.entity';
import type { User } from '@modules/users/entities/user.entity';
import {
  AccountStatus,
  CategoryType,
  CompanyMemberRole,
  CompanyVerificationStatus,
  ApplicationStatus,
  NotificationEntityType,
  NotificationType,
  OpportunityStatus,
  OpportunityType,
  ProfileVisibility,
  ReportStatus,
  ReportTargetType,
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
  oppPendingCompanyDraft: '00000000-0000-4000-8000-000000000046',
  applicationAmina: '00000000-0000-4000-8000-000000000051',
  documentAminaCv: '00000000-0000-4000-8000-000000000061',
  reportOpen: '00000000-0000-4000-8000-000000000071',
} as const;

/** Fixed category IDs referenced by other seed rows. */
export const SeedCategoryIds = {
  industryIt: '00000000-0000-4000-8000-000000000101',
  industryEngineering: '00000000-0000-4000-8000-000000000102',
  domainSoftware: '00000000-0000-4000-8000-000000000201',
  domainData: '00000000-0000-4000-8000-000000000202',
  domainSecurity: '00000000-0000-4000-8000-000000000203',
  domainCloud: '00000000-0000-4000-8000-000000000204',
  skillTypescript: '00000000-0000-4000-8000-000000000301',
  skillNode: '00000000-0000-4000-8000-000000000302',
  skillReact: '00000000-0000-4000-8000-000000000303',
  skillSql: '00000000-0000-4000-8000-000000000304',
  skillPython: '00000000-0000-4000-8000-000000000305',
  skillDocker: '00000000-0000-4000-8000-000000000306',
  skillGit: '00000000-0000-4000-8000-000000000307',
  skillCommunication: '00000000-0000-4000-8000-000000000308',
} as const;

const category = (
  id: string,
  type: CategoryType,
  name: string,
  slug: string,
): CreateInput<Category> => ({
  id,
  type,
  name,
  slug,
  isActive: true,
});

export const SEED_CATEGORIES: CreateInput<Category>[] = [
  category(
    SeedCategoryIds.industryIt,
    CategoryType.INDUSTRY,
    'Information Technology',
    'information-technology',
  ),
  category(
    SeedCategoryIds.industryEngineering,
    CategoryType.INDUSTRY,
    'Engineering',
    'engineering',
  ),
  category(
    SeedCategoryIds.domainSoftware,
    CategoryType.FOCUS_DOMAIN,
    'Software Engineering',
    'software-engineering',
  ),
  category(SeedCategoryIds.domainData, CategoryType.FOCUS_DOMAIN, 'Data Science', 'data-science'),
  category(
    SeedCategoryIds.domainSecurity,
    CategoryType.FOCUS_DOMAIN,
    'Cybersecurity',
    'cybersecurity',
  ),
  category(
    SeedCategoryIds.domainCloud,
    CategoryType.FOCUS_DOMAIN,
    'Cloud Computing',
    'cloud-computing',
  ),
  category(SeedCategoryIds.skillTypescript, CategoryType.SKILL, 'TypeScript', 'typescript'),
  category(SeedCategoryIds.skillNode, CategoryType.SKILL, 'Node.js', 'node-js'),
  category(SeedCategoryIds.skillReact, CategoryType.SKILL, 'React', 'react'),
  category(SeedCategoryIds.skillSql, CategoryType.SKILL, 'SQL', 'sql'),
  category(SeedCategoryIds.skillPython, CategoryType.SKILL, 'Python', 'python'),
  category(SeedCategoryIds.skillDocker, CategoryType.SKILL, 'Docker', 'docker'),
  category(SeedCategoryIds.skillGit, CategoryType.SKILL, 'Git', 'git'),
  category(
    SeedCategoryIds.skillCommunication,
    CategoryType.SKILL,
    'Communication',
    'communication',
  ),
];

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

const profileDefaults = {
  bio: null,
  linkedinUrl: null,
  portfolioUrl: null,
  institutionId: null,
};

export const SEED_STUDENT_PROFILES: CreateInput<StudentProfile>[] = [
  {
    ...profileDefaults,
    userId: SeedIds.studentUser1,
    firstName: 'Amina',
    lastName: 'Example',
    headline: 'Final-year software engineering student',
    bio: 'Enjoys building APIs and contributing to open source.',
    focusDomainId: SeedCategoryIds.domainSoftware,
    location: 'Cairo',
    graduationYear: 2027,
    portfolioUrl: 'https://amina.example.test',
    // Visible to approved companies: lets the frontend demo BR-07 both ways.
    profileVisibility: ProfileVisibility.VERIFIED_COMPANIES,
  },
  {
    ...profileDefaults,
    userId: SeedIds.studentUser2,
    firstName: 'Omar',
    lastName: 'Sample',
    headline: 'Data science enthusiast',
    focusDomainId: SeedCategoryIds.domainData,
    location: 'Alexandria',
    graduationYear: 2028,
    profileVisibility: ProfileVisibility.PRIVATE,
  },
  {
    ...profileDefaults,
    userId: SeedIds.studentUser3,
    firstName: 'Lina',
    lastName: 'Placeholder',
    headline: null,
    focusDomainId: SeedCategoryIds.domainSecurity,
    location: null,
    graduationYear: 2027,
    profileVisibility: ProfileVisibility.PRIVATE,
  },
];

export const SEED_STUDENT_SKILLS: CreateInput<StudentSkill>[] = [
  { studentUserId: SeedIds.studentUser1, skillId: SeedCategoryIds.skillTypescript },
  { studentUserId: SeedIds.studentUser1, skillId: SeedCategoryIds.skillNode },
  { studentUserId: SeedIds.studentUser1, skillId: SeedCategoryIds.skillGit },
  { studentUserId: SeedIds.studentUser2, skillId: SeedCategoryIds.skillSql },
  { studentUserId: SeedIds.studentUser2, skillId: SeedCategoryIds.skillPython },
];

export const SEED_ACHIEVEMENTS: CreateInput<Achievement>[] = [
  {
    studentUserId: SeedIds.studentUser1,
    title: 'University hackathon: 1st place',
    issuer: 'Example University Tech Club',
    description: 'Built a campus event app in 24 hours.',
    achievedOn: '2026-03-14',
  },
];

export const SEED_COMPANIES: CreateInput<Company>[] = [
  {
    id: SeedIds.companyApproved,
    name: 'Brightpath Software',
    industryId: SeedCategoryIds.industryIt,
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
    name: 'Orbit Robotics',
    industryId: SeedCategoryIds.industryEngineering,
    description: 'A fictional robotics start-up waiting for verification.',
    website: null,
    location: 'Giza',
    verificationStatus: CompanyVerificationStatus.PENDING,
    rejectionReason: null,
    verifiedAt: null,
    verifiedByUserId: null,
  },
];

/** Each seeded representative is the OWNER of their company (ADR 0004). */
export const SEED_COMPANY_MEMBERS: CreateInput<CompanyMember>[] = [
  {
    companyId: SeedIds.companyApproved,
    userId: SeedIds.companyUserApproved,
    role: CompanyMemberRole.OWNER,
  },
  {
    companyId: SeedIds.companyPending,
    userId: SeedIds.companyUserPending,
    role: CompanyMemberRole.OWNER,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deadlines are relative to `now` so "future deadline" rules (BR-03) always demo correctly. */
export function buildSeedOpportunities(now: Date = new Date()): CreateInput<Opportunity>[] {
  const inDays = (days: number) => new Date(now.getTime() + days * DAY_MS);
  const C = SeedCategoryIds;
  const base = {
    companyId: SeedIds.companyApproved as string,
    createdByUserId: SeedIds.companyUserApproved as string,
    location: 'Cairo' as string | null,
    isRemote: false,
    closedAt: null as Date | null,
  };

  return [
    {
      ...base,
      id: SeedIds.oppPublished1,
      title: 'Backend Developer Intern (Node.js)',
      description: 'Build REST APIs with NestJS and TypeScript alongside senior engineers.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.PUBLISHED,
      focusDomainId: C.domainSoftware,
      skillIds: [C.skillNode, C.skillTypescript, C.skillGit],
      deadline: inDays(30),
      publishedAt: inDays(-5),
    },
    {
      ...base,
      id: SeedIds.oppPublished2,
      title: 'Junior Data Analyst',
      description: 'Entry-level role analysing product data with SQL and Python.',
      type: OpportunityType.ENTRY_LEVEL_JOB,
      status: OpportunityStatus.PUBLISHED,
      focusDomainId: C.domainData,
      skillIds: [C.skillSql, C.skillPython],
      isRemote: true,
      location: null,
      deadline: inDays(45),
      publishedAt: inDays(-2),
    },
    {
      ...base,
      id: SeedIds.oppDraft,
      title: 'Frontend Intern (React)',
      description: 'Draft listing, not visible to students yet.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.DRAFT,
      focusDomainId: C.domainSoftware,
      skillIds: [C.skillReact, C.skillTypescript],
      deadline: inDays(60),
      publishedAt: null,
    },
    {
      ...base,
      id: SeedIds.oppExpired,
      title: 'QA Intern (deadline passed)',
      description: 'Published but past its deadline: applications must be refused (BR-03).',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.PUBLISHED,
      focusDomainId: C.domainSoftware,
      skillIds: [C.skillCommunication],
      deadline: inDays(-1),
      publishedAt: inDays(-40),
    },
    {
      ...base,
      id: SeedIds.oppClosed,
      title: 'DevOps Intern (closed)',
      description: 'Closed listing kept for history.',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.CLOSED,
      focusDomainId: C.domainCloud,
      skillIds: [C.skillDocker, C.skillGit],
      deadline: inDays(10),
      publishedAt: inDays(-20),
      closedAt: inDays(-3),
    },
    {
      ...base,
      id: SeedIds.oppPendingCompanyDraft,
      companyId: SeedIds.companyPending,
      createdByUserId: SeedIds.companyUserPending,
      title: 'Robotics Engineering Intern',
      description:
        'Draft by a company still waiting for verification: it cannot be published yet (BR-02).',
      type: OpportunityType.INTERNSHIP,
      status: OpportunityStatus.DRAFT,
      focusDomainId: null,
      skillIds: [C.skillPython],
      location: 'Alexandria',
      deadline: inDays(50),
      publishedAt: null,
    },
  ];
}

/** Amina has bookmarked the backend internship. */
export const SEED_SAVED_OPPORTUNITIES: CreateInput<SavedOpportunity>[] = [
  { studentUserId: SeedIds.studentUser1, opportunityId: SeedIds.oppPublished1 },
];

/** Amina's CV (a tiny synthetic PDF), sent with her application. Written to storage at seed time. */
export const SEED_CV = {
  id: SeedIds.documentAminaCv,
  studentUserId: SeedIds.studentUser1,
  originalName: 'amina-cv.pdf',
  mimeType: 'application/pdf',
  content: Buffer.from('%PDF-1.4\n% Synthetic demo CV for Amina (not a real person)\n%%EOF\n'),
} as const;

/** Amina applied to the backend internship; Brightpath has started reviewing it. */
export const SEED_APPLICATIONS: CreateInput<Application>[] = [
  {
    id: SeedIds.applicationAmina,
    opportunityId: SeedIds.oppPublished1,
    companyId: SeedIds.companyApproved,
    studentUserId: SeedIds.studentUser1,
    status: ApplicationStatus.UNDER_REVIEW,
    coverLetter:
      'I build APIs with NestJS in my university projects and would love to learn from your team.',
    cvDocumentId: SeedIds.documentAminaCv,
  },
];

export const SEED_APPLICATION_STATUS_CHANGES: CreateInput<ApplicationStatusChange>[] = [
  {
    applicationId: SeedIds.applicationAmina,
    fromStatus: null,
    toStatus: ApplicationStatus.SUBMITTED,
    changedByUserId: SeedIds.studentUser1,
    note: null,
  },
  {
    applicationId: SeedIds.applicationAmina,
    fromStatus: ApplicationStatus.SUBMITTED,
    toStatus: ApplicationStatus.UNDER_REVIEW,
    changedByUserId: SeedIds.companyUserApproved,
    note: null,
  },
];

export const SEED_NOTIFICATIONS: CreateInput<Notification>[] = [
  {
    recipientUserId: SeedIds.studentUser1,
    type: NotificationType.APPLICATION_STATUS_CHANGED,
    title: 'Application update',
    body: 'Your application for "Backend Developer Intern (Node.js)" is being reviewed.',
    entityType: NotificationEntityType.APPLICATION,
    entityId: SeedIds.applicationAmina,
    readAt: null,
  },
];

/** One report waiting in the admin queue. */
export const SEED_REPORTS: CreateInput<Report>[] = [
  {
    id: SeedIds.reportOpen,
    reporterUserId: SeedIds.studentUser2,
    targetType: ReportTargetType.OPPORTUNITY,
    targetId: SeedIds.oppPublished2,
    reason: 'The listing says applicants must pay a training fee before starting.',
    status: ReportStatus.OPEN,
    handledByUserId: null,
    resolutionNote: null,
    resolvedAt: null,
  },
];
