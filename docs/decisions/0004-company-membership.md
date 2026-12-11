# ADR 0004: Several representatives per company (company membership)

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Phase 3 linked each company to a single representative (`Company.ownerUserId`). Real companies have several recruiters, and the person who registers the company may leave. Adding this later would mean migrating data and rewriting every ownership check, so the team decided to design for it now.

## Decision

- Ownership moves off `Company` into a **`CompanyMember`** link: `(companyId, userId, role)`, with `role` ∈ `OWNER | RECRUITER` (`CompanyMemberRole` in `src/shared/constants`). All members have the platform role `COMPANY`.
- Permissions inside a company live in one place, `CompanyPolicy`:
  - `OWNER`: edit the company profile, request verification, manage members (later).
  - `OWNER` and `RECRUITER`: manage listings and applicants (Phases 5–6).
- **For now** registration still creates **one OWNER per company**, and a user belongs to **at most one** company. Inviting recruiters is a later feature; the data model and repository (`addMember`, `listMembers`) are ready for it.
- Company and memberships form one aggregate behind `CompaniesRepository`, so "create company + owner" can become a single database transaction.
- Domain events about a company carry only `companyId`. Listeners notify all members.

## Consequences

- ✅ Adding recruiters later is a new endpoint, not a migration or a rewrite of ownership checks (BR-05).
- ✅ Losing the original registrant doesn't orphan a company: ownership can be transferred.
- ⚠️ Every company-scoped request resolves the caller's membership (one indexed lookup by `user_id`).
- ⚠️ The "one company per user" rule is a current product limit, enforced by a unique `user_id`. Relaxing it later means choosing an "active company" per request.
- Rejected: keeping `ownerUserId` and adding a recruiter list later (two sources of truth for who can act for a company).
