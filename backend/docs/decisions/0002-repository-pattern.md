# ADR 0002: Repository interfaces with in-memory and Prisma implementations

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The database schema is owned by the database teammate and isn't ready. The backend must not wait for it, must not invent the final schema, and must be able to switch to the real database later without rewriting business logic.

## Decision

- Each module defines a **repository interface** (a "port") plus an injection token, written in domain terms (`findById`, `existsForStudentAndOpportunity`, ...), never SQL or Prisma terms.
- Services depend **only** on that interface.
- Now: an **in-memory** implementation backed by `InMemoryDatabase`, which returns copies so it behaves like a real database. It also comes with synthetic seed data.
- Phase 8: a **Prisma** implementation of the same interface, generated from the delivered schema (`prisma db pull`). `DATA_SOURCE=memory|prisma` chooses which one each module binds.
- Repository methods are `async` from day one, and uniqueness rules (email, student + opportunity) are enforced in both implementations to mirror database constraints.

## Consequences

- ✅ Backend and frontend work proceeds in parallel with the database work.
- ✅ Services and controllers don't change at integration, and the same unit tests run against both implementations.
- ✅ Fast, deterministic tests with no database to start.
- ⚠️ Some duplication: each repository is written twice.
- ⚠️ In-memory filtering can hide performance problems (missing indexes). The indexes we need are listed in `docs/db-requirements.md`.
- ⚠️ Transactions spanning repositories will need a small unit-of-work abstraction when the first one is required. That's deferred until a real use case appears.
- Rejected: **writing Prisma models now** (we would be inventing the schema) and **calling an ORM directly from services** (the database swap would touch every service).
