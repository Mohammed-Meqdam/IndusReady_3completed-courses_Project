# Architecture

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

| Module          | Responsibility                                         | Status                                       |
| --------------- | ------------------------------------------------------ | -------------------------------------------- |
| `health`        | Liveness check (`GET /api/v1/health`)                  | ✅ done                                      |
| `auth`          | Register (student/company), login, refresh, logout, me | ✅ done                                      |
| `users`         | Account core and status (active/suspended)             | ✅ core                                      |
| `students`      | Profile, skills, achievements, visibility              | core (profile on registration); rest Phase 4 |
| `companies`     | Company profile, verification request                  | core (company on registration); rest Phase 4 |
| `documents`     | CV/certificate upload with access control              | Phase 4                                      |
| `categories`    | Industries, focus domains, skills                      | Phase 4                                      |
| `opportunities` | Listings, search/filter, save                          | Phase 5                                      |
| `applications`  | Apply, track, applicant management                     | Phase 6                                      |
| `notifications` | In-app notifications (event listener)                  | Phase 6                                      |
| `admin`         | Dashboard, verification, suspension, moderation        | Phase 7                                      |
| `reports`       | User reports on listings/accounts                      | Phase 7                                      |
| `audit`         | Audit log of sensitive actions (event listener)        | Phase 7                                      |
| `messaging`     | Placeholder for a future sprint                        | later                                        |

Cross-cutting code lives in `src/common` (guards, filters, interceptors, decorators, errors), `src/shared` (constants, events, interfaces) and `src/infrastructure` (database, storage, mail, logger adapters behind interfaces).

## Rules between modules

- Modules talk only through **exported services** or **domain events**. A module never imports another module's repository.
- Side effects (notifications, audit log, email) react to domain events such as `application.status_changed` or `company.verified`, emitted with `@nestjs/event-emitter`. Later this can become a message queue without changing the emitting modules.
- External services (storage, mail, OAuth) sit behind interfaces with drivers selected by configuration.

## Request flow

```
HTTP request
  → helmet, CORS, cookie-parser, JSON body parser          (src/app.setup.ts)
  → pino-http: assigns request id, sets X-Request-Id        (infrastructure/logger)
  → global guards, in order:
      ThrottlerGuard      default limit + stricter "auth" limit on @AuthRateLimit() routes
      JwtAuthGuard        valid access token unless @Public()          → 401
      AccountActiveGuard  loads account, blocks SUSPENDED (BR-08)      → 403
      RolesGuard          @Roles(...) (BR-01)                         → 403
      (ownership checks, BR-05/BR-07, are done in module policies)
  → ValidationPipe: DTO checks → VALIDATION_FAILED          (common/pipes)
  → Controller (thin) → Service (business rules) → Repository interface
  ← ResponseEnvelopeInterceptor: { success: true, data, meta? }   (common/interceptors)
  ✗ any error → AllExceptionsFilter: { success: false, error, requestId }  (common/filters)
```

- Services throw `AppError('SOME_CODE')` and never think in HTTP terms. The status comes from the error catalogue (`common/errors/error-codes.ts`).
- Controllers return plain DTOs, or `PaginatedResult.of(items, total, page, limit)` for lists. The interceptor wraps them.
- Unexpected errors become `500 INTERNAL_ERROR` with a generic message. The stack trace goes only to the log, tagged with the request id.

## Infrastructure (swappable adapters)

| Port (inject by token)               | Now                        | Later                | Chosen by        |
| ------------------------------------ | -------------------------- | -------------------- | ---------------- |
| Repositories (per module)            | `InMemory*Repository`      | `Prisma*Repository`  | `DATA_SOURCE`    |
| `STORAGE_SERVICE` → `StorageService` | `LocalStorageDriver`       | S3-compatible driver | `STORAGE_DRIVER` |
| `MAIL_SERVICE` → `MailService`       | `ConsoleMailDriver`        | SMTP / provider      | `MAIL_DRIVER`    |
| `PASSWORD_HASHER` → `PasswordHasher` | `Argon2PasswordHasher`     | (same)               | —                |
| `DomainEventsPublisher`              | EventEmitter2 (in-process) | message queue        | —                |

All of these are **global** modules, so feature modules inject them without importing anything.

**In-memory data:** `InMemoryDatabase` (`infrastructure/database/in-memory`) holds one `InMemoryTable` per entity. Tables return **copies**, never live references, so the in-memory repositories behave like a real database. With `DATA_SOURCE=memory` and outside production, `SeedService` loads synthetic demo data at startup (`npm run seed` lists the accounts).

## Domain events

The catalogue lives in `src/shared/events/domain-events.ts`: event names like `application.status_changed`, and the payload type for each. Payloads carry **IDs**, not whole entities.

```ts
// Emitting (in a service, after the state change succeeded):
await this.events.publish(DomainEvent.COMPANY_VERIFIED, { companyId, ownerUserId }, { actorId: admin.id });

// Listening (in notifications/audit modules):
@OnEvent(DomainEvent.COMPANY_VERIFIED)
async onVerified(event: DomainEventEnvelope<'company.verified'>) { ... }
```

Rules: emit only **after** the change is saved. Listeners catch their own errors, so a failed notification never fails the business action. Adding an event takes one line in `DomainEvent` and one in `DomainEventPayloads`; the compiler checks both stay in sync.

| Event                                                    | Emitted by           | Typical listeners            |
| -------------------------------------------------------- | -------------------- | ---------------------------- |
| `user.registered`                                        | auth                 | audit, (welcome email later) |
| `user.suspended` / `user.restored`                       | admin                | audit, notifications         |
| `company.verification_requested`                         | companies            | notifications (admins)       |
| `company.verified` / `company.rejected`                  | admin                | notifications, audit         |
| `opportunity.published` / `closed` / `moderated`         | opportunities, admin | audit, recommendations       |
| `application.submitted` / `status_changed` / `withdrawn` | applications         | notifications                |
| `report.created` / `report.resolved`                     | reports              | notifications, audit         |

## Status changes

Every status change goes through `assertTransition(MAP, from, to, role, 'Entity')` (`common/utils/transition.util.ts`), using the maps in `src/shared/constants/transitions.ts`. A disallowed change throws `422 INVALID_STATUS_TRANSITION`. Business conditions that aren't about status, like BR-02 "company approved", are checked in the service.

## How to add a new module

Using a hypothetical `bookmarks` module as the example:

1. **Folder:** `src/modules/bookmarks/` with `entities/`, `dto/`, `repositories/`, `policies/`.
2. **Entity:** `entities/bookmark.entity.ts` is a plain interface extending `BaseEntity` (`@shared/interfaces`). No decorators, no ORM.
3. **Repository port:** `repositories/bookmarks.repository.ts`
   ```ts
   export const BOOKMARKS_REPOSITORY = Symbol('BOOKMARKS_REPOSITORY');
   export interface BookmarksRepository {
     findById(id: string): Promise<Bookmark | null>;
     create(input: CreateInput<Bookmark>): Promise<Bookmark>;
   }
   ```
   Methods are `async` even in memory, because the Prisma version will be.
4. **In-memory adapter:** `repositories/in-memory-bookmarks.repository.ts` implements the interface using `InMemoryDatabase.table<Bookmark>(Tables.BOOKMARKS)`. Add the table name to `Tables` and a line to `docs/db-requirements.md`.
5. **Service:** `bookmarks.service.ts` injects `@Inject(BOOKMARKS_REPOSITORY) repo: BookmarksRepository`. Import the interface with `import { ..., type BookmarksRepository }`, which TypeScript requires for interface-typed constructor parameters. Business rules live here and throw `AppError`.
6. **Policy (if ownership matters):** `policies/bookmark.policy.ts` holds pure functions like `canManage(user, bookmark)`.
7. **DTOs:** request DTOs with `class-validator` and `@ApiProperty({ example })`; response DTOs that never expose internal fields such as `passwordHash`.
8. **Controller:** thin. Decorate each route with `@ApiOperation`, `@ApiEnvelopeResponse(Dto)` or `@ApiPaginatedResponse(Dto)`, and `@ApiErrorResponses(...codes)`.
9. **Module:** `providers: [BookmarksService, { provide: BOOKMARKS_REPOSITORY, useClass: InMemoryBookmarksRepository }]`. Export the service only if other modules need it. Import the module in `AppModule`.
10. **Tests:** `bookmarks.service.spec.ts` for each rule, with the in-memory repository; `test/e2e/bookmarks.e2e-spec.ts` for the main path plus the key failure path.
11. **Docs:** update `shared-values.md`, `api-conventions.md` and `db-requirements.md` if anything shared changed.
