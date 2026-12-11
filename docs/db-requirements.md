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

Email (unique, case-insensitive; the backend stores it lower-cased, max 254 chars), password hash (**at least 255 chars**, argon2id), role, account status, last login (nullable). _(to detail)_

### StudentProfile

One per student user (**unique `user_id`**). `first_name`, `last_name` (≤100), `headline` (≤150, nullable), `bio` (≤2000, nullable), `focus_domain_id` (FK Category of type FOCUS_DOMAIN, nullable), `location` (≤100, nullable), `graduation_year` (nullable), `linkedin_url`, `portfolio_url` (≤255, nullable), `profile_visibility` (`PRIVATE` | `VERIFIED_COMPANIES`, default `PRIVATE`), `institution_id` (see proposal).

### Skill

**No separate table needed:** skills are Category rows of type `SKILL`.

### StudentSkill

`student_user_id`, `skill_id` (FK Category of type SKILL). **Unique (`student_user_id`, `skill_id`)**. No level for now.

### Document

`student_user_id`, `type` (`CV` | `CERTIFICATE` | `SUPPORTING` | `PROFILE_PHOTO`), `original_name` (≤255, display only), `mime_type` (≤100), `size_bytes` (integer), **`storage_key` (up to 500 chars)**, `created_at`, `updated_at`. Index on `student_user_id`. No visibility column: access follows the student's `profile_visibility` and applications. Deleting a document must not cascade into applications that used it as their CV (Phase 6 will reference it; we'll agree on `SET NULL` or soft delete then).

### Achievement

`student_user_id`, `title` (≤150), `issuer` (≤150, nullable), `description` (≤1000, nullable), `achieved_on` (**DATE**, not timestamp). Index on `student_user_id`. Linked document: not used yet.

### Company

`name` (≤150), `industry_id` (FK Category of type INDUSTRY, nullable), `description` (≤2000), `website`, `location`, `verification_status`, `rejection_reason` (≤500), `verified_at`, `verified_by_user_id` (admin; set on approve **and** reject). **No owner column**: who acts for the company is in CompanyMember (ADR 0004). _(to detail)_

### CompanyMember (new, ADR 0004)

Links a COMPANY-role user to the company they represent: `id`, `company_id`, `user_id`, `role` (`OWNER` | `RECRUITER`), `created_at`, `updated_at`.

- **Unique (`company_id`, `user_id`).**
- **Unique `user_id`** for now (a user represents at most one company; this may be relaxed later).
- Index on `company_id`.
- Every company has at least one `OWNER` (enforced by the backend).

### Opportunity

`company_id`, `created_by_user_id` (the company member who created it), `title` (≤150), `description` (≤5000), `type`, `status`, `focus_domain_id` (FK Category of type FOCUS_DOMAIN, nullable), `location` (≤100, nullable; required unless remote), `is_remote`, `deadline` (timestamp with time zone), `published_at`, `closed_at` (nullable). **Indexes** on (`status`, `deadline`), `type`, `company_id`, `focus_domain_id`, `location`, and a **text search** on title + description (+ location).

Skills: a join table **OpportunitySkill** (`opportunity_id`, `skill_id` → Category of type SKILL, unique pair, index on `skill_id`). The backend treats them as a list `skillIds` (max 15).

### Application

Student, opportunity, status, cover letter, CV document used, status history. **Unique (student, opportunity)** (business rule BR-04). _(to detail)_

### SavedOpportunity

`student_user_id`, `opportunity_id`, `created_at` (= saved at). **Unique (`student_user_id`, `opportunity_id`)**, index on (`student_user_id`, `created_at`).

### Notification

Recipient user, type, title, body, link, read at. Index on (recipient, read). _(to detail)_

### Report

Reporter, target type (listing/account), target id, reason, status, resolution note, handled by. _(to detail)_

### AuditLog

Actor, action, target type, target id, metadata (JSON), timestamp. Append-only. _(to detail)_

### Category

`type` (`INDUSTRY` | `FOCUS_DOMAIN` | `SKILL`), `name` (≤100), `slug` (≤100), `is_active` (default true). **Unique (`type`, `slug`)**. Never deleted (referenced by profiles, companies, skills).

### RefreshSession (new, Phase 3)

One row per issued refresh token, used for logout, rotation and theft detection. Fields: `id` (UUID, equals the token's `jti`), `user_id`, `family_id` (UUID, one login on one device), `expires_at`, `revoked_at` (nullable), `replaced_by_id` (nullable), `created_at`, `updated_at`. Indexes on `family_id` and `user_id`. Expired rows can be deleted by a periodic cleanup.

### Institution (**proposal**)

So the platform can serve **several universities**: name, country, email domain(s). StudentProfile gets an optional institution reference. Please confirm whether to include it now or later.

## Open questions

1. Do you agree on PostgreSQL, or will the team use MySQL?
2. Include `Institution` now (recommended) or later?
3. Application status history: a separate table (recommended for auditing) or only the current status?
4. Soft delete (`deleted_at`) for users/opportunities, or hard delete?
5. Will you deliver SQL scripts, a Prisma schema, or a live database we can introspect?
