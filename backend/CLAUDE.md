# CLAUDE.md: guide for Claude Code sessions

IndusReady backend: internship/career-readiness platform API (students, companies, admins).
Full roadmap and rules: `BACKEND_MASTER_PROMPT.md` (Phases 0–8). NestJS-specific notes: @AGENTS.md

**Layout:** this project lives in `backend/` of the team repository (`frontend/` and `database/` belong to
teammates; never edit them). Run every npm command inside `backend/`. Team-wide docs are in the root
`../docs/` (API conventions, shared values, DB requirements, handoff checklist, quickstart, test script,
`openapi.json`); backend-only docs (architecture, ADRs, integration notes) are in `backend/docs/`.
Branches: work on `backend`; `main` changes only through pull requests. Never push `main`.

## Current state

- Phases 1–7 done (setup, foundation, auth, profiles/companies/documents/categories, opportunities,
  applications/notifications/recommendations, admin/reports/audit). **Next: Phase 8 (database integration).**
- **Database not connected yet.** Build every module against a repository _interface_ with an
  in-memory implementation. Do not install Prisma or a DB driver until Phase 8. The DB schema is
  owned by the database teammate; never invent the final schema.

## Stack

Node 24 LTS · TypeScript strict · NestJS 12 (CommonJS build; Nest packages load via `require(esm)`)
· Jest + Supertest · ESLint (typescript-eslint) + Prettier · npm.

## Commands

```
npm run start:dev    npm run build    npm run lint    npm test    npm run test:e2e
npm run openapi:export   # after changing any endpoint or DTO; commit ../docs/openapi.json
```

Run lint, build, unit and e2e tests before declaring work done.

## Architecture rules

- Modular monolith: one folder per feature in `src/modules/<name>`.
- Layering: **controller → service → repository interface (injection token)**.
  Controllers are thin (HTTP + DTO + Swagger only). Services hold business rules and never touch
  Prisma/HTTP. Repository implementations: `in-memory-*.repository.ts` now, Prisma later.
- Modules talk only through exported services or domain events (`@nestjs/event-emitter`);
  never import another module's repository.
- Roles/statuses/transitions live only in `src/shared/constants` (documented in `../docs/shared-values.md`).
- Global HTTP setup lives in `src/app.setup.ts` (used by `main.ts` and e2e tests). Keep them in sync there.
- Path aliases: `@common/*`, `@config/*`, `@shared/*`, `@infrastructure/*`, `@modules/*`.
- Read config via `ConfigService<AppConfig, true>` (`src/config/configuration.ts`), not `process.env`.
  New env vars: add to `.env.example`, `env.validation.ts`, `configuration.ts`, `test/e2e/setup-env.ts` if required.

## Foundation building blocks (use them, don't reinvent)

- Errors: `throw new AppError('CODE')` (`@common/errors`). Codes live in `error-codes.ts` (never rename;
  add new ones + update `../docs/api-conventions.md`). The global filter builds the error envelope.
- Responses: return DTOs or `PaginatedResult.of(...)` (`@common/dto`); the interceptor adds the envelope.
  Swagger: `@ApiEnvelopeResponse`, `@ApiPaginatedResponse`, `@ApiErrorResponses` (`@common/decorators`).
- Status changes: `assertTransition(MAP, from, to, role, 'Entity')` with maps from `@shared/constants`.
- Events: inject `DomainEventsPublisher`, `publish(DomainEvent.X, payload, { actorId })` after saving.
- In-memory repos: `InMemoryDatabase.table<T>(Tables.X)`; seed data in `infrastructure/database/seed`.
- Auth: every route needs a token by default. Use `@Public()` to opt out, `@Roles(Role.X)` to restrict and
  `@CurrentUser() user: AuthUser` (import `type`) to read the caller. Ownership checks go in module `policies/`.
- Infra ports (global): `STORAGE_SERVICE`, `MAIL_SERVICE`, `PASSWORD_HASHER`.
- Sorting: `parseSort(q.sort, ['allowed', 'fields'], fallback)` (`@common/utils/sort.util`) in the controller.
- Hidden-or-missing is one answer: if the caller may not see a resource, throw `AppError.notFound(...)`, not 403.
- Student data access (BR-07) goes through `StudentAccessService` (`canViewProfile`, `canViewDocuments`).
- Gotcha: injecting by interface type requires `import { TOKEN, type MyInterface }` (TS1272 with
  isolatedModules + emitDecoratorMetadata).
- Gotcha: don't use `structuredClone` for entities (cross-realm Dates under Jest); use `deepClone`.

## Conventions

- API under `/api/v1`, plural kebab-case resources, success/error envelopes per `../docs/api-conventions.md`.
- Every endpoint fully documented with Swagger decorators (it is the frontend's contract).
- No `any` without a comment explaining why. Comments explain _why_, not _what_.
- Conventional Commits; never commit `.env`; synthetic data only.
- Update `../docs/` when a shared value, endpoint or DB requirement changes.
