# Handoff checklist

> What the backend needs from, and gives to, the database and frontend teammates. Updated each sprint.

## Setup (Sprint 0)

**Backend gives**

- [x] Repository with scaffold, CI and team docs
- [x] `docs/shared-values.md` (roles, statuses, transitions): for frontend + database
- [x] `docs/api-conventions.md`: for frontend
- [x] `docs/db-requirements.md`: for database
- [x] Swagger contract with the auth endpoints (Phase 3)

**Backend needs**

- [ ] Database: answers to the open questions in `db-requirements.md`
- [ ] Database: first ERD draft
- [ ] Frontend: dev server origin (for `CORS_ORIGINS`, default `http://localhost:5173`)
- [ ] Scrum coordinator: decision on whether admins pre-approve listings (see `shared-values.md`)

## Core foundation (Phase 2)

**Backend gives**

- [x] Response and error envelopes live; error-code catalogue in `docs/api-conventions.md`: for frontend
- [x] Final status transition tables in `docs/shared-values.md`: for frontend + database
- [x] Synthetic demo accounts and listings with fixed IDs (README, `npm run seed`): for frontend
- [x] `X-Request-Id` header on every response (readable via CORS): for frontend bug reports

**Backend needs**

- [ ] Scrum coordinator: confirm the default "approved companies publish directly" (or require admin pre-approval)
- [ ] Database: confirm the application status-history table (needed for the audit trail)

## Auth (Phase 3)

**Backend gives**

- [x] Auth endpoints + token/refresh-cookie flow documented in `docs/api-conventions.md`: for frontend
- [x] `RefreshSession` entity + unique rule StudentProfile.user_id; Company ownership moved to `CompanyMember` (ADR 0004): for database

**Backend needs**

- [x] Frontend and API share a site (same domain or subdomains): **decided**. Keep `AUTH_COOKIE_SAMESITE=strict`.
- [x] Email verification: **not in the MVP (decided)**. New accounts are `ACTIVE`; `PENDING_VERIFICATION` stays in the enum for later.
- [x] Several representatives per company: **decided**. CompanyMember with `OWNER`/`RECRUITER` (ADR 0004); registration still creates one owner.

## Profiles, companies, documents, categories (Phase 4)

**Backend gives**

- [x] Endpoint map, "404 means not yours" rule and upload rules in `docs/api-conventions.md`: for frontend
- [x] `register/company` now takes `industryId` (a category id) instead of free-text `industry`: for frontend
- [x] Category type, profile visibility and allowed file types in `docs/shared-values.md`: for frontend + database
- [x] Detailed StudentProfile, StudentSkill, Document, Achievement, Company, Category fields in `docs/db-requirements.md`: for database

**Backend needs**

- [ ] Scrum coordinator: should admins be able to open student documents (moderation)? **Default: no** (least privilege).
- [ ] Scrum coordinator: may an APPROVED company rename itself? **Default: no**, the verified name is locked; an admin would handle it.
- [ ] Database: confirm Skill as a Category row (no separate Skill table).

## Opportunities (Phase 5)

**Backend gives**

- [x] Search, company listing management and saved listings in `docs/api-conventions.md`; `isOpen` tells the UI when "Apply" is possible: for frontend
- [x] Listing rules and limits in `docs/shared-values.md`: for frontend + database
- [x] Opportunity fields, OpportunitySkill join table, SavedOpportunity unique rule and search indexes in `docs/db-requirements.md`: for database

**Backend needs**

- [ ] Scrum coordinator: still open from Phase 2: must admins pre-approve listings? **Default: no**, approved companies publish directly.
- [ ] Database: full-text search choice (e.g. PostgreSQL `tsvector` on title + description) for the `OpportunitySearch` implementation in Phase 8.

## Applications, notifications, recommendations (Phase 6)

**Backend gives**

- [x] Application, notification and recommendation endpoints in `docs/api-conventions.md` (notifications are polled; no push yet): for frontend
- [x] Application rules, notification types and the recommendation formula in `docs/shared-values.md`: for frontend
- [x] Application, ApplicationStatusChange and Notification fields in `docs/db-requirements.md`: for database

**Backend needs**

- [x] No re-applying after withdrawing: **decided** (BR-04 read strictly).
- [x] A CV is required when applying: **decided** (FR-25). Applying shares the profile and that CV only.
- [x] The application keeps the exact CV it was submitted with: **decided**. CVs are never overwritten (replacing creates a new document) and can't be deleted while an application is active (`409 DOCUMENT_IN_USE`).
- [ ] Database: confirm the separate `ApplicationStatusChange` table.
- [ ] Database: `cv_document_id` must survive deleting the CV after the application is withdrawn or rejected: soft-deleted Document (`deleted_at`) or no foreign key? See `db-requirements.md`.

## Admin, reports, audit (Phase 7)

**Backend gives**

- [x] Admin, report and audit endpoints in `docs/api-conventions.md`: for frontend
- [x] Account status, listing moderation, report rules and new notification types in `docs/shared-values.md`: for frontend
- [x] Report and AuditLog fields in `docs/db-requirements.md`: for database

**Backend needs**

- [x] BR-06 scope: **decided**: every admin write action is audited: company verification decisions, suspend/restore, listing moderation, **every** report status change, and category creation and changes.
- [x] Reporter identity: **decided**: hidden from the reported company or user; only admins see who reported. Notifications to the reported party never mention the report or the reporter.
- [ ] Database: confirm Report and AuditLog (append-only) as described. **Still open.**

## Handoff package

**Backend gives**

- [x] `docs/openapi.json`: the OpenAPI spec as a file (regenerate with `npm run openapi:export`): for frontend
- [x] `docs/frontend-quickstart.md`: run the API, URLs, demo accounts, auth flow, error format: for frontend
- [x] `docs/manual-test-script.md`: step-by-step Swagger run of the full journey and the §14.2 failure cases, with pass/fail columns: for the Scrum coordinator and testers

_Later sprints are added as phases start._
