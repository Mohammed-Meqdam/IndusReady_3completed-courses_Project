import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { AppError } from '@common/errors';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { PASSWORD_HASHER, type PasswordHasher } from '@infrastructure/security/password-hasher';
import { CompaniesService } from '@modules/companies/companies.service';
import { StudentsService } from '@modules/students/students.service';
import { User } from '@modules/users/entities/user.entity';
import { UsersService } from '@modules/users/users.service';
import { AccountStatus, Role } from '@shared/constants';
import { DomainEvent } from '@shared/events';
import { LoginDto } from './dto/login.dto';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { RegisterStudentDto } from './dto/register-student.dto';
import { AuthTokensService } from './tokens/auth-tokens.service';

/** What a successful login/registration/refresh produces; the controller splits it into body + cookie. */
export interface AuthResult {
  user: User;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  /** Verified against when the email doesn't exist, so both cases take the same time. */
  private dummyHash = '';

  constructor(
    private readonly users: UsersService,
    private readonly students: StudentsService,
    private readonly companies: CompaniesService,
    private readonly tokens: AuthTokensService,
    private readonly events: DomainEventsPublisher,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hasher.hash(randomBytes(16).toString('hex'));
  }

  /** Public registration only ever creates STUDENT or COMPANY accounts (BR-09). */
  async registerStudent(dto: RegisterStudentDto): Promise<AuthResult> {
    const user = await this.createAccount(dto.email, dto.password, Role.STUDENT, (u) =>
      this.students.createProfile({
        userId: u.id,
        firstName: dto.firstName,
        lastName: dto.lastName,
      }),
    );
    return this.startSession(user);
  }

  async registerCompany(dto: RegisterCompanyDto): Promise<AuthResult> {
    const user = await this.createAccount(dto.email, dto.password, Role.COMPANY, (u) =>
      this.companies.registerCompany({
        ownerUserId: u.id,
        name: dto.companyName,
        industryId: dto.industryId,
        website: dto.website,
        location: dto.location,
      }),
    );
    return this.startSession(user);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findByEmail(dto.email);
    // Always run argon2 (against a dummy hash for unknown emails) so response time
    // doesn't reveal which emails are registered.
    const passwordOk = await this.hasher.verify(user?.passwordHash ?? this.dummyHash, dto.password);
    if (!user || !passwordOk) throw new AppError('INVALID_CREDENTIALS');

    // Checked only after the password, so suspension status isn't revealed to strangers.
    if (user.status === AccountStatus.SUSPENDED) throw new AppError('ACCOUNT_SUSPENDED');

    await this.users.recordLogin(user.id);
    return this.startSession({ ...user, lastLoginAt: new Date() });
  }

  /** Exchanges a valid refresh token for a new access token AND a new refresh token (rotation). */
  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) throw new AppError('TOKEN_INVALID', 'No refresh token');
    const session = await this.tokens.validateRefreshToken(refreshToken);

    const user = await this.users.findById(session.userId);
    if (!user) {
      await this.tokens.revokeFamily(session.familyId);
      throw new AppError('TOKEN_INVALID');
    }
    if (user.status === AccountStatus.SUSPENDED) {
      await this.tokens.revokeFamily(session.familyId); // BR-08
      throw new AppError('ACCOUNT_SUSPENDED');
    }

    const newRefreshToken = await this.tokens.rotate(session);
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(user);
    return { user, accessToken, expiresIn, refreshToken: newRefreshToken };
  }

  /** Ends this device's session. Never fails: logging out must always "work" for the user. */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    try {
      const session = await this.tokens.validateRefreshToken(refreshToken);
      await this.tokens.revokeFamily(session.familyId);
    } catch {
      // Invalid or already revoked: nothing to end.
    }
  }

  get refreshTtlSeconds(): number {
    return this.tokens.refreshTtlSeconds;
  }

  getProfile(userId: string): Promise<User> {
    return this.users.getById(userId);
  }

  /**
   * Account + role-specific record. There are no transactions in the in-memory
   * store, so if the second step fails the account is removed again (compensation).
   * Phase 8 can replace this with a real database transaction.
   */
  private async createAccount(
    email: string,
    password: string,
    role: Role,
    createRoleRecord: (user: User) => Promise<unknown>,
  ): Promise<User> {
    if (await this.users.findByEmail(email)) throw new AppError('EMAIL_ALREADY_REGISTERED');

    const passwordHash = await this.hasher.hash(password);
    const user = await this.users.createAccount({ email, passwordHash, role });
    try {
      await createRoleRecord(user);
    } catch (error) {
      await this.users.deleteAccount(user.id);
      throw error;
    }

    await this.events.publish(
      DomainEvent.USER_REGISTERED,
      { userId: user.id, role },
      { actorId: user.id },
    );
    return user;
  }

  private async startSession(user: User): Promise<AuthResult> {
    const refreshToken = await this.tokens.startSession(user.id);
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(user);
    return { user, accessToken, expiresIn, refreshToken };
  }
}
