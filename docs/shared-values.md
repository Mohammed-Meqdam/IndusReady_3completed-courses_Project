# Shared values (for frontend and database)

> Audience: frontend and database teammates. These exact strings (UPPER_SNAKE_CASE) are used in
> the API, in the database and in the UI. The backend's single source of truth is
> `src/shared/constants`. **If you need a new value, ask the backend developer first**
> so all three layers stay in sync.

## Roles

| Value     | Who                                                           |
| --------- | ------------------------------------------------------------- |
| `STUDENT` | Student building a profile and applying                       |
| `COMPANY` | Company representative publishing opportunities               |
| `ADMIN`   | Platform administrator (never created by public registration) |

## Company member role (ADR 0004)

| Value       | Can do                                                               |
| ----------- | -------------------------------------------------------------------- |
| `OWNER`     | Edit the company profile, request verification, manage members later |
| `RECRUITER` | Manage listings and applicants                                       |

Both have the platform role `COMPANY`. Registration creates the company with its registrant as `OWNER`.

## Account status

| Value                  | Meaning                                                      |
| ---------------------- | ------------------------------------------------------------ |
| `ACTIVE`               | Can use the platform                                         |
| `PENDING_VERIFICATION` | Reserved for future email verification (not used in the MVP) |
| `SUSPENDED`            | Blocked by an admin; cannot use any authenticated function   |

## Company verification status

`PENDING`, `APPROVED`, `REJECTED`. A company must be `APPROVED` to publish live opportunities.

## Opportunity type

`INTERNSHIP`, `ENTRY_LEVEL_JOB`

## Opportunity status

`DRAFT`, `PENDING`, `PUBLISHED`, `CLOSED`, `REJECTED`

Allowed transitions (source of truth: `src/shared/constants/transitions.ts`):

| From        | To          | By             | Note                                                     |
| ----------- | ----------- | -------------- | -------------------------------------------------------- |
| `DRAFT`     | `PUBLISHED` | Company        | Only if the company is `APPROVED` (BR-02). Default flow. |
| `DRAFT`     | `PENDING`   | Company        | Used only if admin pre-approval of listings is turned on |
| `PENDING`   | `PUBLISHED` | Admin          |                                                          |
| `PENDING`   | `REJECTED`  | Admin          |                                                          |
| `PENDING`   | `DRAFT`     | Company        | Withdraw to edit                                         |
| `PUBLISHED` | `CLOSED`    | Company, Admin | Admin = moderation                                       |
| `REJECTED`  | `DRAFT`     | Company        | Fix and resubmit                                         |
| `CLOSED`    | (final)     |                |                                                          |

Listing rules (Phase 5):

- **Editable** while `DRAFT`, `REJECTED` or `PUBLISHED`; not while `PENDING` or once `CLOSED`.
- **Deletable** only as `DRAFT`; anything ever published is closed instead (it may have applications).
- **Open for applications** (`isOpen`) = `PUBLISHED` and the deadline is in the future (BR-03).
- **Limits** (`src/shared/constants/opportunities.ts`): title 5–150, description 20–5000, max 15 skills, max 200 saved listings per student.

**Decision (default, Phase 2):** approved companies publish directly; admins moderate afterwards. Whether admins must pre-approve every listing is still an open question for the Scrum coordinator. If they say yes, only the service changes: the map already supports it.

## Application status

`SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `SELECTED`, `WITHDRAWN`

Allowed transitions:

| From                                | To                         | By      |
| ----------------------------------- | -------------------------- | ------- |
| `SUBMITTED`                         | `UNDER_REVIEW`, `REJECTED` | Company |
| `SUBMITTED`                         | `WITHDRAWN`                | Student |
| `UNDER_REVIEW`                      | `SHORTLISTED`, `REJECTED`  | Company |
| `UNDER_REVIEW`                      | `WITHDRAWN`                | Student |
| `SHORTLISTED`                       | `SELECTED`, `REJECTED`     | Company |
| `SHORTLISTED`                       | `WITHDRAWN`                | Student |
| `REJECTED`, `SELECTED`, `WITHDRAWN` | (final)                    |         |

A company cannot skip steps (e.g. `SUBMITTED` → `SELECTED`) and `REJECTED` is final.

## Company verification status (transitions)

| From       | To                     | By      |
| ---------- | ---------------------- | ------- |
| `PENDING`  | `APPROVED`, `REJECTED` | Admin   |
| `REJECTED` | `PENDING`              | Company |
| `APPROVED` | (final)                |         |

## Document type

`CV`, `CERTIFICATE`, `SUPPORTING`, `PROFILE_PHOTO`

Allowed file types (source of truth: `src/shared/constants/documents.ts`). At most **20 documents** per student.

| Type            | MIME types                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `CV`            | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`                            |
| `CERTIFICATE`   | `application/pdf`, `image/png`, `image/jpeg`                                                                            |
| `SUPPORTING`    | `application/pdf`, `image/png`, `image/jpeg`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| `PROFILE_PHOTO` | `image/png`, `image/jpeg`, `image/webp`                                                                                 |

## Profile visibility (BR-07)

| Value                | Who besides the student sees the profile and documents          |
| -------------------- | --------------------------------------------------------------- |
| `PRIVATE` (default)  | Only `APPROVED` companies the student applied to (from Phase 6) |
| `VERIFIED_COMPANIES` | Every `APPROVED` company                                        |

Admins can read profiles (moderation) but **not** documents.

## Category type

`INDUSTRY` (companies), `FOCUS_DOMAIN` (students, later listings), `SKILL` (student skills). Categories are never deleted, only deactivated (`isActive: false`).

## Report status

`OPEN`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED`

| From           | To                                     | By    |
| -------------- | -------------------------------------- | ----- |
| `OPEN`         | `UNDER_REVIEW`, `RESOLVED`, `REJECTED` | Admin |
| `UNDER_REVIEW` | `RESOLVED`, `REJECTED`                 | Admin |

An invalid change returns `422 INVALID_STATUS_TRANSITION`, with the allowed targets in `error.details`.
