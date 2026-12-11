import { EventEmitter2 } from '@nestjs/event-emitter';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { CategoriesService } from '@modules/categories/categories.service';
import { InMemoryCategoriesRepository } from '@modules/categories/repositories/in-memory-categories.repository';
import { CompaniesService } from '@modules/companies/companies.service';
import { InMemoryCompaniesRepository } from '@modules/companies/repositories/in-memory-companies.repository';
import {
  AccountStatus,
  CategoryType,
  CompanyVerificationStatus,
  ProfileVisibility,
  Role,
} from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { ApplicationAccessChecker } from './policies/student-access';
import { InMemoryAchievementsRepository } from './repositories/in-memory-achievements.repository';
import { InMemoryStudentProfilesRepository } from './repositories/in-memory-student-profiles.repository';
import { StudentAccessService } from './student-access.service';
import { StudentsService } from './students.service';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const STUDENT = user('student-1', Role.STUDENT);
const OTHER_STUDENT = user('student-2', Role.STUDENT);
const ADMIN = user('admin-1', Role.ADMIN);
const RECRUITER = user('recruiter-1', Role.COMPANY);

async function setup(checker?: ApplicationAccessChecker) {
  const db = new InMemoryDatabase();
  const categories = new CategoriesService(
    new InMemoryCategoriesRepository(db),
    new DomainEventsPublisher(new EventEmitter2()),
  );
  const companiesRepo = new InMemoryCompaniesRepository(db);
  const companies = new CompaniesService(
    companiesRepo,
    new DomainEventsPublisher(new EventEmitter2()),
    categories,
  );
  const profiles = new InMemoryStudentProfilesRepository(db);
  const access = new StudentAccessService(profiles, companies, checker);
  const service = new StudentsService(
    profiles,
    new InMemoryAchievementsRepository(db),
    categories,
    access,
  );

  await service.createProfile({ userId: STUDENT.id, firstName: 'Amina', lastName: 'E' });
  const company = await companies.registerCompany({ ownerUserId: RECRUITER.id, name: 'Acme' });
  const approveCompany = () =>
    companiesRepo.update(company.id, { verificationStatus: CompanyVerificationStatus.APPROVED });
  return { service, access, categories, approveCompany, companyId: company.id };
}

describe('StudentsService', () => {
  it('new profiles are PRIVATE by default (BR-07)', async () => {
    const { service } = await setup();
    expect((await service.getMyProfile(STUDENT.id)).profileVisibility).toBe(
      ProfileVisibility.PRIVATE,
    );
  });

  it('updates only the sent fields; null clears optional ones', async () => {
    const { service } = await setup();
    await service.updateMyProfile(STUDENT.id, { headline: 'Hello', location: 'Cairo' });
    const res = await service.updateMyProfile(STUDENT.id, { headline: null });
    expect(res).toMatchObject({ headline: null, location: 'Cairo', firstName: 'Amina' });
  });

  it('accepts only an active FOCUS_DOMAIN as focus domain', async () => {
    const { service, categories } = await setup();
    const domain = await categories.create(CategoryType.FOCUS_DOMAIN, 'Data Science');
    const skill = await categories.create(CategoryType.SKILL, 'SQL');

    const res = await service.updateMyProfile(STUDENT.id, { focusDomainId: domain.id });
    expect(res.focusDomain).toEqual({ id: domain.id, name: 'Data Science' });
    await expect(
      service.updateMyProfile(STUDENT.id, { focusDomainId: skill.id }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('replaces the skill set with valid SKILL categories, keeping order and dropping duplicates', async () => {
    const { service, categories } = await setup();
    const ts = await categories.create(CategoryType.SKILL, 'TypeScript');
    const sql = await categories.create(CategoryType.SKILL, 'SQL');

    await service.setMySkills(STUDENT.id, [ts.id]);
    const res = await service.setMySkills(STUDENT.id, [sql.id, ts.id, sql.id]);
    expect(res.skills.map((s) => s.name)).toEqual(['SQL', 'TypeScript']);
  });

  describe('achievements', () => {
    it('adds, lists newest first, edits and deletes', async () => {
      const { service } = await setup();
      const a = await service.addAchievement(STUDENT.id, {
        title: 'Old',
        achievedOn: '2024-01-01',
      });
      await service.addAchievement(STUDENT.id, { title: 'New', achievedOn: '2026-01-01' });
      expect((await service.listMyAchievements(STUDENT.id)).map((x) => x.title)).toEqual([
        'New',
        'Old',
      ]);

      await service.updateAchievement(STUDENT.id, a.id, { title: 'Older' });
      await service.deleteAchievement(STUDENT.id, a.id);
      expect((await service.listMyAchievements(STUDENT.id)).map((x) => x.title)).toEqual(['New']);
    });

    it('rejects future or impossible dates', async () => {
      const { service } = await setup();
      await expect(
        service.addAchievement(STUDENT.id, { title: 'x', achievedOn: '2999-01-01' }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
      await expect(
        service.addAchievement(STUDENT.id, { title: 'x', achievedOn: '2025-02-30' }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    });

    it("cannot touch another student's achievement (reported as NOT_FOUND)", async () => {
      const { service } = await setup();
      await service.createProfile({ userId: OTHER_STUDENT.id, firstName: 'O', lastName: 'S' });
      const a = await service.addAchievement(STUDENT.id, {
        title: 'Mine',
        achievedOn: '2025-01-01',
      });
      await expect(service.deleteAchievement(OTHER_STUDENT.id, a.id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });
  });

  describe('viewing a student profile (BR-07)', () => {
    it('admins can view', async () => {
      const { service } = await setup();
      await expect(service.viewProfile(ADMIN, STUDENT.id)).resolves.toBeDefined();
    });

    it('other students cannot (404)', async () => {
      const { service } = await setup();
      await expect(service.viewProfile(OTHER_STUDENT, STUDENT.id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    it('a company sees a VERIFIED_COMPANIES profile only once the company is APPROVED', async () => {
      const { service, approveCompany } = await setup();
      await service.updateMyProfile(STUDENT.id, {
        profileVisibility: ProfileVisibility.VERIFIED_COMPANIES,
      });

      await expect(service.viewProfile(RECRUITER, STUDENT.id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
      await approveCompany();
      await expect(service.viewProfile(RECRUITER, STUDENT.id)).resolves.toBeDefined();
    });

    it('an approved company cannot see a PRIVATE profile unless the student applied to it', async () => {
      let applied = false;
      const { service, approveCompany, companyId } = await setup({
        hasAppliedToCompany: (studentUserId, cId) =>
          Promise.resolve(applied && studentUserId === STUDENT.id && cId === companyId),
      });
      await approveCompany();

      await expect(service.viewProfile(RECRUITER, STUDENT.id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
      applied = true;
      await expect(service.viewProfile(RECRUITER, STUDENT.id)).resolves.toBeDefined();
    });

    it('an application shares the profile but not every document (only its CV, via applications)', async () => {
      const { access, approveCompany } = await setup({
        hasAppliedToCompany: () => Promise.resolve(true),
      });
      await approveCompany();
      await expect(access.canViewProfile(RECRUITER, STUDENT.id)).resolves.toBe(true);
      await expect(access.canViewDocuments(RECRUITER, STUDENT.id)).resolves.toBe(false);
    });
  });
});
