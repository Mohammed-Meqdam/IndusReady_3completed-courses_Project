import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '@config/configuration';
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
import { PASSWORD_HASHER, type PasswordHasher } from '@infrastructure/security/password-hasher';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.interface';
import type { Document } from '@modules/documents/entities/document.entity';
import { DocumentType } from '@shared/constants';
import { InMemoryDatabase, Tables } from '../in-memory/in-memory-database';
import {
  buildSeedOpportunities,
  SEED_SAVED_OPPORTUNITIES,
  SEED_CV,
  SEED_APPLICATIONS,
  SEED_APPLICATION_STATUS_CHANGES,
  SEED_NOTIFICATIONS,
  SEED_REPORTS,
  buildSeedUsers,
  DEMO_PASSWORD,
  SEED_CATEGORIES,
  SEED_COMPANIES,
  SEED_COMPANY_MEMBERS,
  SEED_ACHIEVEMENTS,
  SEED_STUDENT_PROFILES,
  SEED_STUDENT_SKILLS,
} from './seed-data';

/**
 * Loads the synthetic demo data into the in-memory store at startup.
 * Runs only when DATA_SOURCE=memory and NODE_ENV is not production, so demo
 * accounts with a known password can never exist in a real deployment.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly db: InMemoryDatabase,
    private readonly config: ConfigService<AppConfig, true>,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const { source } = this.config.get('data', { infer: true });
    const { isProduction } = this.config.get('app', { infer: true });
    if (source !== 'memory' || isProduction) return;

    if (this.db.table<User>(Tables.USERS).count() > 0) return; // already seeded
    await this.seed();
  }

  /** Clears the store and loads the demo data again (also used by tests). */
  async seed(): Promise<void> {
    this.db.reset();
    // All demo accounts share one password, so hash once (argon2 is deliberately slow).
    const passwordHash = await this.hasher.hash(DEMO_PASSWORD);

    const categories = this.db.table<Category>(Tables.CATEGORIES);
    SEED_CATEGORIES.forEach((c) => categories.insert(c));

    const users = this.db.table<User>(Tables.USERS);
    buildSeedUsers(passwordHash).forEach((u) => users.insert(u));

    const profiles = this.db.table<StudentProfile>(Tables.STUDENT_PROFILES);
    SEED_STUDENT_PROFILES.forEach((p) => profiles.insert(p));
    const skills = this.db.table<StudentSkill>(Tables.STUDENT_SKILLS);
    SEED_STUDENT_SKILLS.forEach((s) => skills.insert(s));
    const achievements = this.db.table<Achievement>(Tables.ACHIEVEMENTS);
    SEED_ACHIEVEMENTS.forEach((a) => achievements.insert(a));

    const companies = this.db.table<Company>(Tables.COMPANIES);
    SEED_COMPANIES.forEach((c) => companies.insert(c));
    const members = this.db.table<CompanyMember>(Tables.COMPANY_MEMBERS);
    SEED_COMPANY_MEMBERS.forEach((m) => members.insert(m));

    const opportunities = this.db.table<Opportunity>(Tables.OPPORTUNITIES);
    buildSeedOpportunities().forEach((o) => opportunities.insert(o));
    const saved = this.db.table<SavedOpportunity>(Tables.SAVED_OPPORTUNITIES);
    SEED_SAVED_OPPORTUNITIES.forEach((s) => saved.insert(s));

    // Applications require a CV (FR-25), so Amina's must exist as a real file.
    const cvFile = await this.storage.save(SEED_CV.content, {
      extension: 'pdf',
      folder: 'documents',
    });
    this.db.table<Document>(Tables.DOCUMENTS).insert({
      id: SEED_CV.id,
      studentUserId: SEED_CV.studentUserId,
      type: DocumentType.CV,
      originalName: SEED_CV.originalName,
      mimeType: SEED_CV.mimeType,
      sizeBytes: cvFile.size,
      storageKey: cvFile.key,
    });

    const applications = this.db.table<Application>(Tables.APPLICATIONS);
    SEED_APPLICATIONS.forEach((a) => applications.insert(a));
    const history = this.db.table<ApplicationStatusChange>(Tables.APPLICATION_STATUS_CHANGES);
    SEED_APPLICATION_STATUS_CHANGES.forEach((h) => history.insert(h));
    const notifications = this.db.table<Notification>(Tables.NOTIFICATIONS);
    SEED_NOTIFICATIONS.forEach((n) => notifications.insert(n));
    const reports = this.db.table<Report>(Tables.REPORTS);
    SEED_REPORTS.forEach((r) => reports.insert(r));

    this.logger.log(
      `Seeded demo data: ${users.count()} users, ${companies.count()} companies, ` +
        `${opportunities.count()} opportunities (run "npm run seed" to list logins)`,
    );
  }
}
