# Database requirements (for the database teammate)

> Audience: the database developer, who **owns the schema**. This page lists what the backend
> needs. It is a request, not a schema: names and types are yours to decide. Mismatches found at
> integration go in [integration-notes.md](../backend/docs/integration-notes.md). Status values must match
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

`student_user_id`, `type` (`CV` | `CERTIFICATE` | `SUPPORTING` | `PROFILE_PHOTO`), `original_name` (≤255, display only), `mime_type` (≤100), `size_bytes` (integer), **`storage_key` (up to 500 chars)**, `created_at`, `updated_at`. Index on `student_user_id`. No visibility column: access follows the student's `profile_visibility` and applications. **CV rule (Phase 6):** a `CV` document is never overwritten (replacing one creates a new row), and it cannot be deleted while an application that is not `WITHDRAWN` or `REJECTED` references it (the backend answers `409 DOCUMENT_IN_USE`).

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

`opportunity_id`, `company_id` (copied from the listing: company-side lists and access checks need no join), `student_user_id`, `status`, `cover_letter` (≤5000, nullable), `cv_document_id` (**required**, FR-25; references Document). The application is locked to this exact CV: the file is never overwritten, and the backend refuses to delete it while the application is active (`SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `SELECTED`). Once the application is `WITHDRAWN` or `REJECTED` the student may delete the CV and the application keeps the id for its history, so the reference must survive that delete: either a soft-deleted Document (`deleted_at`) or no foreign-key constraint (to agree), `created_at` (= submitted at), `updated_at`. **Unique (`student_user_id`, `opportunity_id`)** (BR-04, withdrawn included). Indexes on (`company_id`, `status`), `opportunity_id`, (`student_user_id`, `created_at`).

### ApplicationStatusChange (new, Phase 6)

The status history (answers open question 3: a separate table). `application_id`, `from_status` (nullable: the submission), `to_status`, `changed_by_user_id`, `note` (≤500, nullable), `created_at`. Index on (`application_id`, `created_at`). Append-only.

### SavedOpportunity

`student_user_id`, `opportunity_id`, `created_at` (= saved at). **Unique (`student_user_id`, `opportunity_id`)**, index on (`student_user_id`, `created_at`).

### Notification

`recipient_user_id`, `type` (see shared-values), `title` (≤150), `body` (≤1000), `entity_type` (`APPLICATION` | `OPPORTUNITY` | `COMPANY` | `REPORT`, nullable), `entity_id` (nullable; not a foreign key, the target may be deleted), `read_at` (nullable), `created_at`. Index on (`recipient_user_id`, `read_at`, `created_at`).

### Report

`reporter_user_id` (FK User), `target_type` (`OPPORTUNITY` | `USER`), `target_id` (UUID; **not** a foreign key, it points to different tables), `reason` (≤1000), `status` (`OPEN` | `UNDER_REVIEW` | `RESOLVED` | `REJECTED`), `handled_by_user_id` (FK User, nullable), `resolution_note` (≤500, nullable), `resolved_at` (nullable), `created_at`, `updated_at`. Indexes on (`status`, `created_at`) for the admin queue and (`reporter_user_id`, `target_type`, `target_id`, `status`) for the duplicate check.

### AuditLog

`actor_user_id` (FK User, nullable for system actions), `action` (≤64, the event name, e.g. `user.suspended`), `target_type` (`USER` | `COMPANY` | `OPPORTUNITY` | `REPORT` | `CATEGORY`), `target_id` (UUID, not a foreign key), `metadata` (JSON object of strings: reason, note, status change, changed category fields), `occurred_at` (when it happened), `created_at`. **Append-only**: the backend never updates or deletes rows (a DB-level guard such as revoking UPDATE/DELETE is welcome). Indexes on `occurred_at`, (`actor_user_id`, `occurred_at`) and (`target_type`, `target_id`).

### Category

`type` (`INDUSTRY` | `FOCUS_DOMAIN` | `SKILL`), `name` (≤100), `slug` (≤100), `is_active` (default true). **Unique (`type`, `slug`)**. Never deleted (referenced by profiles, companies, skills).

### RefreshSession (new, Phase 3)

One row per issued refresh token, used for logout, rotation and theft detection. Fields: `id` (UUID, equals the token's `jti`), `user_id`, `family_id` (UUID, one login on one device), `expires_at`, `revoked_at` (nullable), `replaced_by_id` (nullable), `created_at`, `updated_at`. Indexes on `family_id` and `user_id`. Expired rows can be deleted by a periodic cleanup.

### Institution (**proposal**)

So the platform can serve **several universities**: name, country, email domain(s). StudentProfile gets an optional institution reference. Please confirm whether to include it now or later.

## Open questions

1. Do you agree on PostgreSQL, or will the team use MySQL?
2. Include `Institution` now (recommended) or later?
3. ~~Application status history~~: the backend now uses a separate `ApplicationStatusChange` table (Phase 6). Please confirm.
4. Soft delete (`deleted_at`) for users/opportunities, or hard delete?
5. Will you deliver SQL scripts, a Prisma schema, or a live database we can introspect?
