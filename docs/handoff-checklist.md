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
- [x] `RefreshSession` entity + unique rules (StudentProfile.user_id, Company.owner_user_id): for database

**Backend needs**

- [ ] Frontend: confirm the frontend and API share a site in deployment (otherwise `AUTH_COOKIE_SAMESITE=none` + HTTPS)
- [ ] Scrum coordinator: is email verification required before using the platform? (Not built; accounts start `ACTIVE`.)

_Later sprints are added as phases start._
