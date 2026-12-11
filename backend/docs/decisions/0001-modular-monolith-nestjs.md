# ADR 0001: Modular monolith with NestJS

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

IndusReady starts as a university project built by a 4-person team (one backend developer), but it should be usable by several universities and many companies later. We need a structure that a small team can build and run easily today, that new developers can understand quickly, and that can grow without a rewrite. The database schema is owned by a separate teammate and is not ready yet.

## Decision

- Build **one deployable application** (a monolith) split into **independent feature modules** (auth, students, companies, opportunities, applications, ...) with strict boundaries.
- Use **NestJS** (TypeScript, strict mode): its modules, dependency injection and guards map directly onto these boundaries and are a widely known convention.
- Inside each module: **controller → service → repository interface**. Services depend on interfaces, so in-memory repositories now and Prisma repositories later are interchangeable.
- Modules communicate only through exported services or **domain events**.

## Consequences

- ✅ One codebase, one deployment, simple local setup and debugging: right for a small team.
- ✅ Backend work is not blocked by the database: in-memory repositories now, real database later, with no service changes.
- ✅ A module with clear boundaries can be extracted into a separate service if scale ever requires it.
- ⚠️ Boundaries are enforced by convention and code review, not by the runtime. Reviewers must reject cross-module repository imports.
- ⚠️ Everything scales together. That's acceptable at the expected size.
- Rejected alternatives: **microservices** (too much operational overhead for this team and stage), **an unstructured Express app** (doesn't hold up as the team and features grow).
