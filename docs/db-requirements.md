# Database requirements (for the database teammate)

> Audience: the database developer, who **owns the schema**. This page lists what the backend
> needs. It is a request, not a schema: names and types are yours to decide. Mismatches found at
> integration go in [integration-notes.md](integration-notes.md). Status values must match
> [shared-values.md](shared-values.md).

## General needs

- Primary keys: **UUID**.
- Every table: `created_at`, `updated_at` (UTC timestamps).
- Enum-like columns use the exact strings in `shared-values.md`.
- Engine: PostgreSQL proposed (the backend code doesn't depend on the engine).

## Entities the backend expects

Fields marked _(to detail)_ are refined sprint by sprint.

### User

Email (unique, case-insensitive), password hash (**at least 255 chars**, argon2), role, account status, last login. _(to detail)_

### StudentProfile

One per student user. Name, headline, bio, focus domain, location, graduation year, profile visibility, institution (see proposal). _(to detail)_

### Skill

Name (unique). Managed as a category. _(to detail)_

### StudentSkill

Student ↔ skill (unique pair), optional level. _(to detail)_

### Document

Owner (student), type, original file name, **stored path/key (up to 500 chars)**, MIME type, size in bytes, visibility. _(to detail)_

### Achievement

Student, title, description, date, optional linked document. _(to detail)_

### Company

Representative user, name, industry, description, website, location, verification status, rejection reason, verified at/by. _(to detail)_

### Opportunity

Company, title, description, type, status, focus domain, location, remote flag, deadline, required skills/tags. **Indexes** on status, type, deadline, location and a text search on title/description. _(to detail)_

### Application

Student, opportunity, status, cover letter, CV document used, status history. **Unique (student, opportunity)** (business rule BR-04). _(to detail)_

### SavedOpportunity

Student ↔ opportunity (unique pair). _(to detail)_

### Notification

Recipient user, type, title, body, link, read at. Index on (recipient, read). _(to detail)_

### Report

Reporter, target type (listing/account), target id, reason, status, resolution note, handled by. _(to detail)_

### AuditLog

Actor, action, target type, target id, metadata (JSON), timestamp. Append-only. _(to detail)_

### Category

Type (industry / focus domain / skill), name, unique (type, name). _(to detail)_

### Institution (**proposal**)

So the platform can serve **several universities**: name, country, email domain(s). StudentProfile gets an optional institution reference. Please confirm whether to include it now or later.

## Open questions

1. Do you agree on PostgreSQL, or will the team use MySQL?
2. Include `Institution` now (recommended) or later?
3. Application status history: a separate table (recommended for auditing) or only the current status?
4. Soft delete (`deleted_at`) for users/opportunities, or hard delete?
5. Will you deliver SQL scripts, a Prisma schema, or a live database we can introspect?
