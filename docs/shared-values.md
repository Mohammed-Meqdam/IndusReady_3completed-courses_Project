# Shared values (for frontend and database)

> Audience: frontend and database teammates. These exact strings (UPPER_SNAKE_CASE) are used in
> the API, in the database and in the UI. The backend's single source of truth is
> `backend/src/shared/constants`. **If you need a new value, ask the backend developer first**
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

Only admins change it: `ACTIVE` ↔ `SUSPENDED` (BR-08). Admin accounts can't be suspended. Suspending also revokes every refresh session, so the user is signed out everywhere.

## Company verification status

`PENDING`, `APPROVED`, `REJECTED`. A company must be `APPROVED` to publish live opportunities.

## Opportunity type

`INTERNSHIP`, `ENTRY_LEVEL_JOB`

## Opportunity status

`DRAFT`, `PENDING`, `PUBLISHED`, `CLOSED`, `REJECTED`

Allowed transitions (source of truth: `backend/src/shared/constants/transitions.ts`):

| From        | To          | By             | Note                                                     |
| ----------- | ----------- | -------------- | -------------------------------------------------------- |
| `DRAFT`     | `PUBLISHED` | Company        | Only if the company is `APPROVED` (BR-02). Default flow. |
| `DRAFT`     | `PENDING`   | Company        | Used only if admin pre-approval of listings is turned on |
| `PENDING`   | `PUBLISHED` | Admin          |                                                          |
| `PENDING`   | `REJECTED`  | Admin          |                                                          |
| `PENDING`   | `DRAFT`     | Company        | Withdraw to edit                                         |
| `PUBLISHED` | `CLOSED`    | Company, Admin | Admin = moderation "close" (final)                       |
| `PUBLISHED` | `REJECTED`  | Admin          | Moderation "take down": hidden, the company can fix it   |
| `REJECTED`  | `DRAFT`     | Company        | Fix and resubmit                                         |
| `CLOSED`    | (final)     |                |                                                          |

Listing rules (Phase 5):

- **Editable** while `DRAFT`, `REJECTED` or `PUBLISHED`; not while `PENDING` or once `CLOSED`.
- **Deletable** only as `DRAFT`; anything ever published is closed instead (it may have applications).
- **Open for applications** (`isOpen`) = `PUBLISHED` and the deadline is in the future (BR-03).
- **Limits** (`backend/src/shared/constants/opportunities.ts`): title 5–150, description 20–5000, max 15 skills, max 200 saved listings per student.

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

- **Active** applications (`SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `SELECTED`) share the student's profile and attached CV with the company.
- **BR-04:** one application per student and listing, **also after withdrawing** (no re-applying).
- **CV required** (FR-25), and the application is **locked to that exact CV**: CVs are never overwritten (replacing one creates a new document), and a CV attached to an active application can't be deleted (`409 DOCUMENT_IN_USE`).
- Every change (and the submission) is kept in the status history, with an optional company note (max 500 chars) that the student sees.

## Notification type

| Value                                   | Sent to         | When                                       |
| --------------------------------------- | --------------- | ------------------------------------------ |
| `APPLICATION_SUBMITTED`                 | company members | A student applied to one of their listings |
| `APPLICATION_WITHDRAWN`                 | company members | A student withdrew                         |
| `APPLICATION_STATUS_CHANGED`            | the student     | The company moved their application        |
| `COMPANY_VERIFIED` / `COMPANY_REJECTED` | company members | An admin decided on verification           |
| `OPPORTUNITY_MODERATED`                 | company members | An admin took down or closed a listing     |
| `REPORT_CREATED`                        | active admins   | Someone sent a report                      |
| `REPORT_RESOLVED`                       | the reporter    | An admin made a final decision             |

`entityType` (`APPLICATION`, `OPPORTUNITY`, `COMPANY`, `REPORT`) + `entityId` tell the frontend what to open.

## Recommendations

Rule-based and explainable: **+3** when a listing's focus domain matches the student's, **+2** per skill the student has that the listing asks for. Only open listings the student hasn't applied to; nothing is suggested until the student sets a focus domain or skills.

## Company verification status (transitions)

| From       | To                     | By      |
| ---------- | ---------------------- | ------- |
| `PENDING`  | `APPROVED`, `REJECTED` | Admin   |
| `REJECTED` | `PENDING`              | Company |
| `APPROVED` | (final)                |         |

## Document type

`CV`, `CERTIFICATE`, `SUPPORTING`, `PROFILE_PHOTO`

Allowed file types (source of truth: `backend/src/shared/constants/documents.ts`). At most **20 documents** per student.

| Type            | MIME types                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `CV`            | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`                            |
| `CERTIFICATE`   | `application/pdf`, `image/png`, `image/jpeg`                                                                            |
| `SUPPORTING`    | `application/pdf`, `image/png`, `image/jpeg`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| `PROFILE_PHOTO` | `image/png`, `image/jpeg`, `image/webp`                                                                                 |

## Profile visibility (BR-07)

| Value                | Who besides the student sees the profile and documents                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `PRIVATE` (default)  | `APPROVED` companies the student has an **active** application with: the profile, plus only the CV attached to that application |
| `VERIFIED_COMPANIES` | Every `APPROVED` company: profile and all documents                                                                             |

Admins can read profiles (moderation) but **not** documents. A withdrawn or rejected application no longer shares anything.

## Category type

`INDUSTRY` (companies), `FOCUS_DOMAIN` (students, later listings), `SKILL` (student skills). Categories are never deleted, only deactivated (`isActive: false`).

## Report status

`OPEN`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED`

| From           | To                                     | By    |
| -------------- | -------------------------------------- | ----- |
| `OPEN`         | `UNDER_REVIEW`, `RESOLVED`, `REJECTED` | Admin |
| `UNDER_REVIEW` | `RESOLVED`, `REJECTED`                 | Admin |

Report rules (Phase 7, `backend/src/shared/constants/reports.ts`):

- **Target type**: `OPPORTUNITY` (published listings only) or `USER`. Students and company users can report; not themselves.
- One **pending** (`OPEN` or `UNDER_REVIEW`) report per reporter and target.
- **The reporter stays anonymous** to the reported company or user: only admins see `reporterUserId`. Nothing sent to the reported party mentions the report.
- Reason 10–1000 characters. A final decision (`RESOLVED` = action taken, `REJECTED` = no violation) needs a note of 5–500 characters, shown to the reporter.
- Admin reasons for suspending, taking down or closing: 5–500 characters.

## Audit target type

`USER`, `COMPANY`, `OPPORTUNITY`, `REPORT`, `CATEGORY`. The audit `action` is the domain event name. **Every admin write action is audited (BR-06)**: company verification decisions, suspend/restore, listing moderation, every report status change, and category creation and changes.

An invalid change returns `422 INVALID_STATUS_TRANSITION`, with the allowed targets in `error.details`.
