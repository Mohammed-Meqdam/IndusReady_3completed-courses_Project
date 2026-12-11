# IndusReady: Backend API

> This folder is the backend part of the team repository. See the [root README](../README.md) for the
> layout and branch rules. Run every command below **inside `backend/`**.

IndusReady is an internship and career-readiness platform. **Students** build professional profiles and apply to internships and entry-level jobs, **companies** publish opportunities and manage applicants, and **administrators** verify companies and moderate the platform.

This folder is the **backend**: a REST API (`/api/v1`) built with NestJS and TypeScript, designed as a modular monolith so it can grow from a university project to multi-university use.

> **Status:** Phases 1–7 done (up to admin, reports and audit). The database is **not connected yet**; the API runs on an in-memory store with synthetic demo data until the database teammate delivers the schema. Roadmap: [`BACKEND_MASTER_PROMPT.md`](BACKEND_MASTER_PROMPT.md); handoffs: [`docs/handoff-checklist.md`](../docs/handoff-checklist.md).

## Requirements

- **Node.js 24 LTS** (see `.nvmrc`; with nvm-windows: `nvm install 24` then `nvm use 24`)
- **npm** 10+
- Git

## Setup

```bash
cd backend
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Then open `.env` and set real values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (they must differ). Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Start the API in watch mode:

```bash
npm run start:dev
```

The app checks every environment variable at startup and **refuses to start** if one is missing or invalid. The error lists each problem.

## Demo data

With `DATA_SOURCE=memory` (the default), the API loads **synthetic** demo data at every startup. It never does this in production. All accounts use the password `Demo@12345`:

| Email                           | Role    | Notes                                    |
| ------------------------------- | ------- | ---------------------------------------- |
| `admin@indusready.test`         | ADMIN   | The only way to get an admin (BR-09)     |
| `amina.student@indusready.test` | STUDENT |                                          |
| `omar.student@indusready.test`  | STUDENT |                                          |
| `lina.student@indusready.test`  | STUDENT | **Suspended** (tests BR-08)              |
| `hr@brightpath.test`            | COMPANY | Brightpath Software: **approved**        |
| `hr@orbit-robotics.test`        | COMPANY | Orbit Robotics: **pending** verification |

There are also six sample listings: two published, one draft, one past its deadline, one closed, and a draft from the pending company (it can't be published, BR-02). Amina has one saved listing and an application under review (with a notification about it). Data resets on restart.

## URLs (local)

| What                                      | URL                                 |
| ----------------------------------------- | ----------------------------------- |
| Health check                              | http://localhost:3000/api/v1/health |
| Swagger / OpenAPI docs (the API contract) | http://localhost:3000/api/docs      |

## Scripts

| Script                   | What it does                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `npm run start:dev`      | Start with auto-reload                                                                |
| `npm run start:prod`     | Run the compiled build (`dist/`)                                                      |
| `npm run build`          | Compile TypeScript to `dist/`                                                         |
| `npm run lint`           | ESLint with auto-fix (`lint:check` = no fixes, used in CI)                            |
| `npm run format`         | Prettier on `src/` and `test/`                                                        |
| `npm test`               | Unit tests (`*.spec.ts` next to the code)                                             |
| `npm run test:watch`     | Unit tests in watch mode                                                              |
| `npm run test:cov`       | Unit tests with a coverage report in `coverage/`                                      |
| `npm run test:e2e`       | End-to-end tests (`test/e2e/*.e2e-spec.ts`)                                           |
| `npm run seed`           | Print the demo accounts                                                               |
| `npm run openapi:export` | Write the OpenAPI spec to the root `docs/openapi.json` (run after changing endpoints) |

Git hooks (Husky, installed by `npm install` here, run from the repository root) run ESLint and Prettier on staged backend files before each commit, and check that commit messages follow [Conventional Commits](CONTRIBUTING.md).

## Environment variables

All variables are documented in [`.env.example`](.env.example) and validated in [`src/config/env.validation.ts`](src/config/env.validation.ts).

| Group         | Variables                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------- |
| App           | `NODE_ENV`, `PORT`, `API_PREFIX`, `API_VERSION`, `CORS_ORIGINS`, `LOG_LEVEL`                 |
| Auth          | `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` |
| Data          | `DATA_SOURCE` (`memory` now, `prisma` later), `DATABASE_URL`                                 |
| Storage       | `STORAGE_DRIVER`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`                                              |
| Mail          | `MAIL_DRIVER`                                                                                |
| Rate limiting | `THROTTLE_TTL` (seconds), `THROTTLE_LIMIT`                                                   |

## Main dependencies

| Package                                                       | Purpose                                                                      |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `@nestjs/config`, `joi`                                       | Typed config and environment validation at startup                           |
| `@nestjs/swagger`                                             | OpenAPI docs at `/api/docs` (the API contract for the frontend)              |
| `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt` | JWT authentication                                                           |
| `argon2`                                                      | Password hashing                                                             |
| `@nestjs/throttler`                                           | Rate limiting                                                                |
| `@nestjs/event-emitter`                                       | Domain events (notifications, audit log)                                     |
| `@nestjs/terminus`                                            | `/health` endpoint                                                           |
| `class-validator`, `class-transformer`                        | Request validation through DTOs                                              |
| `helmet`, `cookie-parser`                                     | Security headers; refresh-token cookie                                       |
| `nestjs-pino`, `pino-http` (+ `pino-pretty` in dev)           | Structured logging with a request id                                         |
| `file-type`                                                   | Checks the real type of uploaded files (magic bytes), not just the extension |

Dev tooling: Jest + Supertest (tests), ESLint (typescript-eslint) + Prettier, Husky + lint-staged + commitlint.

## Folder overview

```
src/
  main.ts              # bootstrap (logger, Swagger)
  app.setup.ts         # global HTTP setup shared with e2e tests (prefix, versioning, helmet, CORS, validation)
  app.module.ts        # root module: config, logger, throttler, events, feature modules
  config/              # typed configuration + env validation
  common/              # decorators, guards, filters, interceptors, pipes, DTOs, error codes, utils
  shared/              # constants (roles, statuses, transitions), domain events, base interfaces
  infrastructure/      # database, storage, mail, logger adapters (swappable drivers)
  modules/             # one folder per feature (auth, users, students, companies, opportunities, ...)
test/e2e/              # end-to-end tests
docs/                  # backend documents: architecture, ADRs, integration notes
../docs/               # team documents: API conventions, shared values, DB requirements, handoffs, OpenAPI
uploads/               # local file storage (git-ignored)
```

## Documents

Team-wide documents live in the root [`docs/`](../docs/) folder; backend-only ones in `backend/docs/`.

- [CONTRIBUTING.md](CONTRIBUTING.md): branches, commits, pull requests
- [docs/architecture.md](docs/architecture.md): modules, layers, events
- [docs/frontend-quickstart.md](../docs/frontend-quickstart.md): start here, for the **frontend**
- [docs/api-conventions.md](../docs/api-conventions.md): for the **frontend**
- [docs/openapi.json](../docs/openapi.json): the API contract as a file (for client generation)
- [docs/manual-test-script.md](../docs/manual-test-script.md): acceptance run in Swagger, with pass/fail columns
- [docs/shared-values.md](../docs/shared-values.md): for the **frontend and database**
- [docs/db-requirements.md](../docs/db-requirements.md)
- [docs/handoff-checklist.md](../docs/handoff-checklist.md): what each member gives and needs, per phase: for the **database**
- [docs/decisions/](docs/decisions/): architecture decision records (modular monolith, repository pattern, JWT auth, company membership)
- [docs/integration-notes.md](docs/integration-notes.md): backend ↔ database mismatches (Phase 8)
