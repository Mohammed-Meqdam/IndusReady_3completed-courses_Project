# Architecture

> Starter version. Sections marked _to be completed_ are filled in as each phase lands.

## Style: modular monolith

One deployable NestJS application, split into **independent feature modules** with clear boundaries. Any module can later be extracted into its own service without rewriting the others. See [ADR 0001](decisions/0001-modular-monolith-nestjs.md).

## Layers inside a module

```
Controller          HTTP only: routes, DTO validation, Swagger docs, no business logic
    ↓ calls
Service             Business rules (BR-01 … BR-09); no HTTP or database code
    ↓ depends on an INTERFACE (injection token)
Repository port  ←  InMemory repository (now)  /  Prisma repository (when the DB is delivered)
```

Because services depend only on the repository **interface**, switching from in-memory data to the real database (`DATA_SOURCE=memory|prisma`) changes **no** service or controller.

## Modules

| Module          | Responsibility                                         | Status  |
| --------------- | ------------------------------------------------------ | ------- |
| `health`        | Liveness check (`GET /api/v1/health`)                  | ✅ done |
| `auth`          | Register (student/company), login, refresh, logout, me | Phase 3 |
| `users`         | Account core and status (active/suspended)             | Phase 3 |
| `students`      | Profile, skills, achievements, visibility              | Phase 4 |
| `companies`     | Company profile, verification request                  | Phase 4 |
| `documents`     | CV/certificate upload with access control              | Phase 4 |
| `categories`    | Industries, focus domains, skills                      | Phase 4 |
| `opportunities` | Listings, search/filter, save                          | Phase 5 |
| `applications`  | Apply, track, applicant management                     | Phase 6 |
| `notifications` | In-app notifications (event listener)                  | Phase 6 |
| `admin`         | Dashboard, verification, suspension, moderation        | Phase 7 |
| `reports`       | User reports on listings/accounts                      | Phase 7 |
| `audit`         | Audit log of sensitive actions (event listener)        | Phase 7 |
| `messaging`     | Placeholder for a future sprint                        | later   |

Cross-cutting code lives in `src/common` (guards, filters, interceptors, decorators, errors), `src/shared` (constants, events, interfaces) and `src/infrastructure` (database, storage, mail, logger adapters behind interfaces).

## Rules between modules

- Modules talk only through **exported services** or **domain events**. A module never imports another module's repository.
- Side effects (notifications, audit log, email) react to domain events such as `application.status_changed` or `company.verified`, emitted with `@nestjs/event-emitter`. Later this can become a message queue without changing the emitting modules.
- External services (storage, mail, OAuth) sit behind interfaces with drivers selected by configuration.

## Request flow

_To be completed in Phase 2:_ request id → logger → throttler → JWT guard → roles guard → account-active guard → validation pipe → controller → service → response envelope interceptor / exception filter.

## Domain events

_To be completed in Phase 2 (event catalogue in `src/shared/events`)._

## How to add a new module

_To be completed in Phase 2 (step-by-step with the first real module as the example)._
