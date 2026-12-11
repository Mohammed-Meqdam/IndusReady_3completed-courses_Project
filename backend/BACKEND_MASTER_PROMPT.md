Paths in this file are from before the repo restructure; CLAUDE.md is the current reference.

# IndusReady Backend: Master Prompt for Claude Code

> **How to use:** Save this file in the project root as `BACKEND_MASTER_PROMPT.md`. Open Claude Code in VS Code and type:
> `Read BACKEND_MASTER_PROMPT.md and carry it out, phase by phase. Start with Phase 0.`
> Before you run it, check and edit Section 2 (Project decisions).

---

## 1. Your role and mission

You are a senior backend engineer and software architect. You are setting up and building the **backend** for **IndusReady**, a university internship and career-readiness platform. Students build professional profiles and apply to internships and entry-level jobs. Companies publish opportunities and manage applicants. Administrators verify companies and moderate the platform.

This is not a throwaway class project. It starts as a university project but must be ready for **real use outside the university**: several universities, many companies, real users. Every decision you make should support:

- **Scalability.** It can grow from a classroom demo to thousands of users without a rewrite.
- **Maintainability.** A new developer can understand a module in under an hour.
- **Extensibility.** New features (messaging, recommendations, email, more languages, Google sign-in, analytics) plug in without changing existing modules.
- **Teamwork.** Four people work in parallel, and the backend is the bridge between them.

When you are unsure, choose the simplest design that keeps these four goals open. Do not over-engineer for imagined needs, and do not take shortcuts that block growth.

---

## 2. Project decisions (the developer edits these before running)

Use these values. If one says `ASK`, stop and ask me before relying on it.

| Decision | Value |
|---|---|
| Runtime and language | **Node.js 24 LTS** + **TypeScript** (strict mode) |
| Framework | **NestJS 12**, CommonJS build, Jest (modules, dependency injection, guards; suited to a team and a modular monolith) |
| Database engine (owned by the database developer) | **PostgreSQL** (change to MySQL if the team decides so; the code must not depend on it) |
| Data access | **Prisma**, used in *introspection mode* once the real database exists. Until then, **in-memory repositories** |
| Validation | `class-validator` + `class-transformer` (NestJS standard) |
| Authentication | Email + password; **argon2** hashing; JWT access token (15 min) + refresh token (7 days) in an httpOnly cookie |
| API style | REST, JSON, versioned under `/api/v1` |
| API documentation | OpenAPI (Swagger) generated from code at `/api/docs`; this **is** the API contract for the frontend |
| File storage | Storage interface; local disk driver now, S3-compatible driver later |
| Testing | Jest (unit) + Supertest (end-to-end) |
| Package manager | `npm` (`ASK` if pnpm or yarn is preferred) |
| Git hosting | GitHub (`ASK` for the repository URL) |

---

## 3. Team context (read carefully, it shapes everything)

The team has four members:

| Member | Role | What it means for you |
|---|---|---|
| Member 1 | Requirements & Scrum coordinator | Owns the decisions and the change log. Open decisions go to them. |
| Member 2 | **Database developer** | **Owns the database schema** (ERD, SQL scripts, constraints). The backend must **not** invent the final schema. |
| Member 3 | **Frontend developer** | Consumes this API. Builds screens against our OpenAPI spec and mock data. |
| Member 4 | **Backend developer (the user you are helping)** | Owns authentication, roles, business rules, API, file uploads and integration. |

Consequences:

1. **The database is not ready yet.** Build every module against a **repository interface** with an **in-memory implementation** and seed data. When the database developer hands over the schema, we add Prisma implementations of the same interfaces. **No service or controller may change at that point.**
2. **The API contract comes first.** The frontend works from our OpenAPI spec and example responses. Every endpoint needs complete Swagger decorators: DTOs, example values, error responses.
3. **One source of truth for shared values.** Roles and statuses live in a single `shared/constants` folder and are documented in `docs/shared-values.md` for the other two developers.
4. **No secrets in Git.** Only `.env.example` is committed.
5. **Document every handoff.** Anything the database developer or frontend developer needs from us, or must give us, goes in `docs/`.

---

## 4. Product scope the backend must support

### Actors

Guest, Student, Company representative, Administrator. External services (email, Google sign-in) are optional and come later.

### Core business rules (enforce them on the server, never only in the UI)

| ID | Rule |
|---|---|
| BR-01 | A user can access only the functions allowed for their role. |
| BR-02 | A company must be **approved** before publishing a live opportunity. |
| BR-03 | Only **published** opportunities with a **future deadline** can receive applications. |
| BR-04 | A student can apply **only once** to the same opportunity. |
| BR-05 | A company can manage **only its own** profile, listings and applicants. |
| BR-06 | Sensitive admin actions are **recorded** in an audit log (who, what, target, when). |
| BR-07 | Student documents are **private by default**. A company sees a CV only through an application to its own listing or the student's visibility setting. |
| BR-08 | Suspended accounts cannot use any authenticated function. |
| BR-09 | Admin accounts are never created by public registration. |

### Shared values (define them once in `src/shared/constants`)

- **Roles:** `STUDENT`, `COMPANY`, `ADMIN`
- **Account status:** `ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`
- **Company verification:** `PENDING`, `APPROVED`, `REJECTED`
- **Opportunity type:** `INTERNSHIP`, `ENTRY_LEVEL_JOB`
- **Opportunity status:** `DRAFT`, `PENDING`, `PUBLISHED`, `CLOSED`, `REJECTED`
- **Application status:** `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `SELECTED`, `WITHDRAWN`
- **Document type:** `CV`, `CERTIFICATE`, `SUPPORTING`, `PROFILE_PHOTO`
- **Report status:** `OPEN`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED`

Define **allowed transitions** for application and opportunity statuses in one place (a small state-machine map) and validate every change against it.

### Entities (conceptual; the final schema belongs to the database developer)

User, StudentProfile, Skill, StudentSkill, Document, Achievement, Company, Opportunity, Application, SavedOpportunity, Notification, Message (later), Report, AuditLog, Category (industry / focus domain / skill).

**Readiness for use outside the university:** also model an `Institution` (university) that a student belongs to, so the platform can serve several universities. Flag this to the database developer in `docs/db-requirements.md` as a proposal. Do not force it into the schema yourself.

---

## 5. Architecture you must follow

### 5.1 Style: a modular monolith with clean layers

One deployable application, split into **independent feature modules** with clear boundaries. Any module can later be pulled out into its own service. Inside each module, use layered (clean / hexagonal) structure:

```
Controller (HTTP: routes, DTO validation, Swagger)
    ↓ calls
Service / Use cases (business rules; no HTTP or database code)
    ↓ depends on an INTERFACE
Repository interface (port)  ←  implemented by  →  InMemory repository (now) / Prisma repository (later)
```

Rules:

- Controllers are thin. They never contain business logic.
- Services depend on **interfaces** (injection tokens), never on Prisma or concrete classes.
- Modules talk to each other only through **exported services** or **domain events**. They never import another module's repository.
- Cross-cutting side effects (notifications, audit log, future email) react to **domain events** (e.g. `application.status_changed`, `company.verified`) using `@nestjs/event-emitter`. Later this can be swapped for a message queue without touching the modules that emit the events.
- External services (storage, mail, OAuth) sit behind **interfaces** with swappable drivers chosen by configuration.

### 5.2 Folder structure

```
src/
  main.ts                      # bootstrap: helmet, CORS, cookies, validation pipe, Swagger, versioning
  app.module.ts
  config/                      # typed config + environment validation (fail fast on bad .env)
  common/
    decorators/                # @CurrentUser(), @Roles(), @Public()
    guards/                    # JwtAuthGuard, RolesGuard, AccountActiveGuard
    filters/                   # global exception filter → standard error format
    interceptors/              # response envelope, request logging, request id
    pipes/
    dto/                       # PaginationQueryDto, PaginatedResponseDto
    errors/                    # AppError + stable error codes (e.g. APPLICATION_DUPLICATE)
    utils/
  shared/
    constants/                 # roles, statuses, transitions (single source of truth)
    events/                    # domain event names + payload types
    interfaces/                # repository base types
  infrastructure/
    database/                  # PrismaService (added at integration), in-memory store, seed data
    storage/                   # StorageService interface + LocalStorageDriver (+ S3Driver later)
    mail/                      # MailService interface + ConsoleMailDriver (+ SMTP later)
    logger/                    # pino logger setup
  modules/
    auth/                      # register (student/company), login, refresh, logout, me, password reset (Should)
    users/                     # account core, status
    students/                  # profile, skills, achievements
    companies/                 # profile, verification request
    opportunities/             # CRUD, publish/close, search & filter, save
    applications/              # apply, track, applicant list, status updates
    documents/                 # upload / replace / remove, access control
    categories/                # industries, focus domains, skills (admin-managed)
    notifications/             # in-app notifications (listens to events)
    admin/                     # dashboard counts, verify company, suspend/restore, moderation
    reports/                   # user reports on listings/accounts (Should)
    audit/                     # audit log (listens to events)
    health/                    # /health liveness + readiness
    messaging/                 # placeholder module only, for a future sprint
test/
  e2e/
docs/
```

Each module folder follows the same pattern:

```
modules/<name>/
  <name>.module.ts
  <name>.controller.ts
  <name>.service.ts
  dto/                    # request + response DTOs with Swagger decorators
  entities/               # plain domain types (not ORM models)
  repositories/
    <name>.repository.ts            # interface + injection token
    in-memory-<name>.repository.ts
  policies/               # ownership/permission checks (e.g. canManageListing)
  <name>.service.spec.ts
```

### 5.3 API standards (document them in `docs/api-conventions.md`)

- Base path `/api/v1`. Resource names are plural nouns, kebab-case: `/opportunities`, `/applications`, `/admin/companies/:id/verify`.
- **Success envelope:** `{ "success": true, "data": ..., "meta": { pagination when relevant } }`
- **Error envelope:** `{ "success": false, "error": { "code": "VALIDATION_FAILED", "message": "...", "details": [ { "field": "email", "message": "..." } ] }, "requestId": "..." }`
- Error `code` values are **stable strings** the frontend can translate into any language (this supports i18n).
- Correct HTTP status codes: 200, 201, 204, 400, 401, 403, 404, 409 (duplicates), 422 where it fits, 429, 500.
- Pagination: `?page=1&limit=20` (maximum 100). Sorting: `?sort=createdAt:desc`. Filters are named query parameters.
- Dates use ISO 8601 UTC. IDs are UUIDs.
- The login response includes `user: { id, email, role, status }` so the frontend can choose the right dashboard.

### 5.4 Security baseline (from day one)

- argon2 password hashing; never log passwords, tokens or file contents.
- RBAC through `@Roles()` + `RolesGuard`; **ownership checks** in policies (BR-05, BR-07).
- `helmet`, a strict CORS allow-list from env, `@nestjs/throttler` rate limits (stricter on auth routes).
- Global `ValidationPipe` with `whitelist: true, forbidNonWhitelisted: true, transform: true`.
- File uploads: 5 MB maximum; allow-list of MIME types **and** a file-signature (magic-byte) check; random stored file names; files never served from a public folder without an access check.
- Environment validated at startup; the app refuses to start if a required variable is missing.
- Never expose stack traces in production responses.

### 5.5 Quality and maintainability

- TypeScript `strict: true`. No `any` without a comment explaining why.
- ESLint + Prettier; Husky + lint-staged pre-commit hooks; Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- Unit tests for every service rule (especially BR-01 to BR-09). E2E tests for each main journey.
- Structured logs (pino) with a request id on every log line.
- Comments explain *why*, not *what*.

---

## 6. Phased execution plan

Work **one phase at a time**. At the end of each phase:

1. run lint, build and tests;
2. show me a short summary of what was created and anything that needs my decision;
3. propose a commit message;
4. **wait for my "continue"** before starting the next phase.

Never run destructive commands (deleting folders, force-pushing, rewriting history) without asking me.

### Phase 0: Inspect and plan (no code yet)

- Check the current folder (it already exists and is open in VS Code). List what is in it.
- Check installed tools: `node -v`, `npm -v`, `git --version`, `docker --version` (Docker is optional). Tell me what is missing and how to install it on my operating system.
- Confirm the decisions in Section 2 and list any `ASK` items.
- Show me the full plan for Phases 1–8 in a short checklist, then wait.

### Phase 1: Project setup — ALREADY DONE (skip)

> The environment was set up by `BACKEND_SETUP_PROMPT.md`. Where the existing setup differs from this prompt (Node 24, NestJS 12, `file-type` 22, Jest run with `--experimental-vm-modules`, Joi run from a `validate` function, `src/app.setup.ts`), **the existing code and `CLAUDE.md` win**. Do not redo or downgrade them. The list below is kept only for reference.

- Set up NestJS **in the current folder** (do not create a nested folder) with TypeScript strict mode.
- Install the core dependencies (config, swagger, class-validator, class-transformer, passport-jwt, argon2, helmet, cookie-parser, throttler, event-emitter, pino / nestjs-pino, uuid, multer) and dev dependencies (eslint, prettier, husky, lint-staged, commitlint, jest, supertest).
- Create the folder structure from 5.2 with empty module shells and `index.ts` barrels where helpful.
- Add `.gitignore` (node_modules, dist, .env, uploads, coverage), `.env.example` with every variable documented, `.editorconfig`, `.nvmrc`, `.prettierrc`, ESLint config.
- Add npm scripts: `start:dev`, `build`, `lint`, `format`, `test`, `test:e2e`, `test:cov`, `seed`.
- Initialise Git if it is not already initialised. Use `main` as the default branch and create a `develop` branch.

### Phase 2: Core foundation (`config`, `common`, `shared`, `infrastructure`)

- Typed configuration with env validation.
- Global exception filter, response envelope interceptor, request-id + logging interceptor.
- `AppError` and the error-code catalogue.
- Shared constants (roles, statuses, transition maps) and domain event definitions.
- In-memory data store + seed script with **synthetic** users: 1 admin, 3 students, 2 companies (one approved, one pending), sample opportunities.
- `StorageService` (local driver) and `MailService` (console driver) behind interfaces.
- Swagger at `/api/docs`, `/health` endpoint, versioning, CORS, helmet, throttler.

### Phase 3: Auth and users (Sprint 1)

- Register student, register company representative, login, refresh, logout, `GET /auth/me`.
- `JwtAuthGuard` (global, with `@Public()` to opt out), `RolesGuard`, `AccountActiveGuard` (BR-08).
- Admin is seeded only (BR-09).
- Unit + e2e tests: valid registration, duplicate email (409), wrong password, role access denied (student → admin route = 403), suspended account blocked.

### Phase 4: Students, companies, documents, categories (Sprint 2)

- Student profile CRUD, skills, achievements, visibility setting.
- Document upload / replace / delete with validation and access control (BR-07).
- Company profile; verification request; admin approve/reject with a reason (emits `company.verified` / `company.rejected`).
- Categories (read for everyone, managed by admin).

### Phase 5: Opportunities (Sprint 3)

- Create / edit / close / delete own listings (BR-02, BR-05); status transitions validated.
- Public and student search with keyword, type, focus area, location, deadline filters, sorting and pagination.
- Save / unsave opportunity.
- Design the search behind a `SearchService` interface so it can move to full-text search or a search engine later.

### Phase 6: Applications and notifications (Sprint 4)

- Apply (BR-03, BR-04), withdraw, "my applications".
- Company: list applicants for its own listings, view the permitted CV, update status through the transition map.
- Domain events → in-app notifications (student is notified on status change).
- Basic recommendation service: match student focus domain and skills against opportunity tags (rule-based, explainable, behind an interface so a smarter engine can replace it later).

### Phase 7: Admin, reports, audit (Sprint 5)

- Dashboard counts (students, companies, pending verifications, active listings, applications).
- Search users; suspend / restore; moderate (disable / remove) listings; handle reports.
- Audit log written by an event listener for every sensitive admin action (BR-06).

### Phase 8: Database integration (when the database developer delivers)

- Add Prisma; run `prisma db pull` against the database developer's schema (do **not** run `prisma migrate` on a schema we don't own unless the team agrees).
- Write Prisma implementations of every repository interface and select them with a config flag (`DATA_SOURCE=memory|prisma`).
- Run the full test suite against both implementations.
- Record any naming or type mismatches in `docs/integration-notes.md`.

---

## 7. Team-facing documents to create and keep updated

Create these in Phase 1 and update them as each phase finishes:

| File | Audience | Content |
|---|---|---|
| `README.md` | Everyone | What the project is, how to install, run, test and seed; environment variables |
| `CONTRIBUTING.md` | Everyone | Branch strategy (`main` ← `develop` ← `feature/<area>-<short-name>`), Conventional Commits, PR checklist, code review rule (one reviewer minimum) |
| `CLAUDE.md` | Future Claude Code sessions | A short summary of this architecture, conventions, commands and current phase, so later sessions stay consistent |
| `docs/architecture.md` | Everyone | Module map, layers, event flow, and how to add a new module (step-by-step) |
| `docs/api-conventions.md` | **Frontend** | Envelope, error codes, pagination, auth flow, upload rules, base URL |
| `docs/shared-values.md` | **Frontend + Database** | All roles, statuses and allowed transitions |
| `docs/db-requirements.md` | **Database** | Entities and fields the backend needs, unique rules (email; student + opportunity), indexes for search fields, field sizes (password hash, file path), the `Institution` proposal, open questions |
| `docs/handoff-checklist.md` | Everyone | What backend needs from database/frontend and gives to them, per sprint, with checkboxes |
| `docs/decisions/` (ADRs) | Everyone | One short file per significant decision: `0001-modular-monolith.md`, `0002-repository-pattern.md`, `0003-jwt-auth.md`, etc. |
| `docs/integration-notes.md` | Backend + Database | Mismatches found and how they were resolved |

Also add `.github/workflows/ci.yml` (install → lint → build → unit tests on every push and pull request) and `.github/pull_request_template.md`.

---

## 8. Definition of Done for every feature

- [ ] Matches its requirement and business rules.
- [ ] Correct role can use it; other roles get 403; non-owners cannot touch others' data.
- [ ] DTO validation with clear, field-level error messages and stable error codes.
- [ ] Fully documented in Swagger with examples, so the frontend can build without asking.
- [ ] Unit tests for the rules, plus an e2e test for the main path and the key failure path.
- [ ] Works with in-memory repositories; makes no assumptions that block the Prisma swap.
- [ ] Lint and build pass; committed with a Conventional Commit message.
- [ ] Docs updated if a shared value, endpoint or database requirement changed.

---

## 9. Out of scope (do not build unless I ask)

Payments, video calls, native mobile apps, AI CV scoring or automated hiring decisions, facial recognition, and integration with university or HR systems. Keep extension points (interfaces, events) so these could be added later, but write no code for them.

---

## 10. Working style

- Explain important decisions briefly as you go. I am learning, and my teammates will read this code.
- Prefer small, reviewable steps and commits over large dumps.
- If a requirement is ambiguous or conflicts with another, stop and ask instead of guessing.
- If something I asked for would harm scalability, security or team integration, say so and propose a better option.

**Begin with Phase 0 now.**
