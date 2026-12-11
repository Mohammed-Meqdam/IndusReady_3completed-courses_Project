import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '@config/configuration';
import type { Company } from '@modules/companies/entities/company.entity';
import type { Opportunity } from '@modules/opportunities/entities/opportunity.entity';
import type { StudentProfile } from '@modules/students/entities/student-profile.entity';
import type { User } from '@modules/users/entities/user.entity';
import { PASSWORD_HASHER, type PasswordHasher } from '@infrastructure/security/password-hasher';
import { InMemoryDatabase, Tables } from '../in-memory/in-memory-database';
import {
  buildSeedOpportunities,
  buildSeedUsers,
  DEMO_PASSWORD,
  SEED_COMPANIES,
  SEED_STUDENT_PROFILES,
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

    const users = this.db.table<User>(Tables.USERS);
    buildSeedUsers(passwordHash).forEach((u) => users.insert(u));

    const profiles = this.db.table<StudentProfile>(Tables.STUDENT_PROFILES);
    SEED_STUDENT_PROFILES.forEach((p) => profiles.insert(p));

    const companies = this.db.table<Company>(Tables.COMPANIES);
    SEED_COMPANIES.forEach((c) => companies.insert(c));

    const opportunities = this.db.table<Opportunity>(Tables.OPPORTUNITIES);
    buildSeedOpportunities().forEach((o) => opportunities.insert(o));

    this.logger.log(
      `Seeded demo data: ${users.count()} users, ${companies.count()} companies, ` +
        `${opportunities.count()} opportunities (run "npm run seed" to list logins)`,
    );
  }
}
