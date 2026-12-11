# API conventions (for the frontend)

> Audience: the frontend developer. The live, always-current contract is Swagger at
> **`http://localhost:3000/api/docs`** (also as a file: [`openapi.json`](openapi.json)). New here? Start with
> [`frontend-quickstart.md`](frontend-quickstart.md). This page explains the rules that apply to every endpoint.

## Base URL and versioning

- Local base URL: `http://localhost:3000/api/v1`
- Every route is versioned: `/api/v1/...`. A breaking change will get `/api/v2/...`, and v1 stays available during the transition.
- Resource names are plural, kebab-case nouns: `/opportunities`, `/applications`, `/admin/companies/:id/verify`.
- IDs are **UUIDs**. Dates are **ISO 8601 in UTC** (`2026-12-11T10:00:00.000Z`).

## Success response

```json
{
  "success": true,
  "data": { "...": "..." },
  "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 }
}
```

`meta` appears only on paginated lists.

## Error response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [{ "field": "email", "message": "email must be an email" }]
  },
  "requestId": "6f1c2e0a-..."
}
```

- `error.code` is a **stable string**. Use it, not `message`, to decide what to show the user. That also makes translation into other languages easy. `message` is English text meant for developers and logs.
- `details` appears only when there is something field-specific, mostly on `VALIDATION_FAILED`. Nested fields use dots: `address.city`.
- Sending a field the endpoint doesn't accept is an error (`VALIDATION_FAILED`, "property X should not exist"). Unknown fields are never silently ignored.
- `requestId` is also returned in the `X-Request-Id` header on **every** response, and CORS lets your code read it. Include it in bug reports so the backend can find the matching logs. You may send your own `X-Request-Id` (letters, digits, `.`, `_`, `-`, max 128 chars); otherwise the server generates one.
- A 500 response never contains internal details. The real error is in the server log under the same `requestId`.

### Error codes

The catalogue lives in `backend/src/common/errors/error-codes.ts`. Codes are never renamed or reused: new situations get new codes. Each endpoint in Swagger lists the codes it can return.

| Code                        | HTTP | Default message                                                    |
| --------------------------- | ---- | ------------------------------------------------------------------ |
| `VALIDATION_FAILED`         | 400  | Request validation failed                                          |
| `BAD_REQUEST`               | 400  | Bad request                                                        |
| `MALFORMED_JSON`            | 400  | Request body is not valid JSON                                     |
| `UNAUTHENTICATED`           | 401  | Authentication required                                            |
| `INVALID_CREDENTIALS`       | 401  | Email or password is wrong                                         |
| `TOKEN_INVALID`             | 401  | Token is invalid or expired                                        |
| `FORBIDDEN`                 | 403  | You are not allowed to do this                                     |
| `ACCOUNT_SUSPENDED`         | 403  | This account is suspended                                          |
| `ROLE_NOT_ALLOWED`          | 403  | Your role cannot use this function                                 |
| `NOT_RESOURCE_OWNER`        | 403  | You can only manage your own resources                             |
| `COMPANY_NOT_APPROVED`      | 403  | Your company must be approved before publishing                    |
| `NOT_FOUND`                 | 404  | Resource not found                                                 |
| `ROUTE_NOT_FOUND`           | 404  | Route not found                                                    |
| `CONFLICT`                  | 409  | Conflict with the current state                                    |
| `EMAIL_ALREADY_REGISTERED`  | 409  | An account with this email already exists                          |
| `APPLICATION_DUPLICATE`     | 409  | You have already applied to this opportunity                       |
| `PAYLOAD_TOO_LARGE`         | 413  | Request is too large                                               |
| `FILE_TOO_LARGE`            | 413  | File is too large                                                  |
| `FILE_TYPE_NOT_ALLOWED`     | 415  | This file type is not allowed                                      |
| `DOCUMENT_IN_USE`           | 409  | This CV is attached to an active application and cannot be deleted |
| `BUSINESS_RULE_VIOLATION`   | 422  | The request breaks a business rule                                 |
| `INVALID_STATUS_TRANSITION` | 422  | This status change is not allowed                                  |
| `OPPORTUNITY_NOT_OPEN`      | 422  | This opportunity is not accepting applications                     |
| `RATE_LIMITED`              | 429  | Too many requests                                                  |
| `INTERNAL_ERROR`            | 500  | Something went wrong on our side                                   |
| `SERVICE_UNAVAILABLE`       | 503  | Service temporarily unavailable                                    |

The auth, company, opportunity, application and file codes are reserved now and start appearing in the phase that builds that feature.

| HTTP            | Meaning                                                                  |
| --------------- | ------------------------------------------------------------------------ |
| 200 / 201 / 204 | OK / created / no content                                                |
| 400             | Validation failed (see `details`)                                        |
| 401             | Not logged in, or access token expired: call refresh                     |
| 403             | Logged in but not allowed (wrong role, not the owner, account suspended) |
| 404             | Not found                                                                |
| 409             | Conflict, e.g. email already registered or already applied               |
| 422             | Request is valid but breaks a business rule (e.g. deadline passed)       |
| 429             | Too many requests: slow down                                             |
| 500             | Server error (report it with the `requestId`)                            |

## Pagination, sorting, filtering

- `?page=1&limit=20` (default 20, **max 100**). A larger `limit` is a `VALIDATION_FAILED` error, not silently capped.
- `?sort=createdAt:desc` (field `:asc|desc`). Each list endpoint documents which fields it can sort by.
- Filters are named query parameters, e.g. `/opportunities?type=INTERNSHIP&location=Cairo&q=react`
- Paginated responses put the page info in `meta`: `{ page, limit, total, totalPages }`.

## Demo data (development)

When the backend runs with `DATA_SOURCE=memory`, it loads synthetic demo accounts at startup (all with password `Demo@12345`). Run `npm run seed` in the `backend/` folder to list them: one admin, three students (one suspended), an approved company and a pending company, plus sample listings. The data resets on every restart. IDs are fixed, e.g. the published "Backend Developer Intern" listing is always `00000000-0000-4000-8000-000000000041`.

## Authentication

Every endpoint requires a logged-in user **unless Swagger shows no lock icon** (public endpoints: register, login, refresh, logout, health, categories (read), public company pages, listing search and listing details).

| Endpoint                      | Body                                                                 | Result                                                                                                                                                 |
| ----------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth/register/student` | `{ email, password, firstName, lastName }`                           | 201 + login result                                                                                                                                     |
| `POST /auth/register/company` | `{ email, password, companyName, industryId?, website?, location? }` | 201 + login result. The company starts with verification `PENDING`. `industryId` is the id of an `INDUSTRY` category (`GET /categories?type=INDUSTRY`) |
| `POST /auth/login`            | `{ email, password }`                                                | 200 + login result                                                                                                                                     |
| `POST /auth/refresh`          | (none; uses the cookie)                                              | 200 + login result with a **new** cookie                                                                                                               |
| `POST /auth/logout`           | (none; uses the cookie)                                              | 204, cookie cleared                                                                                                                                    |
| `GET /auth/me`                | (none)                                                               | 200 + the account                                                                                                                                      |

**Login result** (`data`):

```json
{
  "accessToken": "eyJhbGciOi...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "…",
    "email": "amina.student@indusready.test",
    "role": "STUDENT",
    "status": "ACTIVE",
    "lastLoginAt": "…",
    "createdAt": "…"
  }
}
```

- **Access token** (15 min): the frontend keeps it **in memory only** (a variable or state store), never in localStorage, sessionStorage or a cookie. Anything JavaScript can persist, an XSS attack can steal. Send it as `Authorization: Bearer <token>`. Use `user.role` to choose the dashboard.
- **Refresh token** (7 days): the server sets it as an **httpOnly cookie** (`refresh_token`, path `/api/v1/auth`). JavaScript can't read it, and it's sent only to the auth endpoints. The frontend sends **every** API request with `credentials: 'include'` (axios: `withCredentials: true`). This is required for the refresh cookie on `/auth/*` and harmless elsewhere; one rule is simpler than remembering which calls need it.
- **When a request returns 401** (`TOKEN_INVALID` or `UNAUTHENTICATED`), call `POST /auth/refresh` once, then retry the request. If refresh also returns 401, send the user to the login page.
- **Refresh only once at a time.** Each refresh rotates the cookie, and presenting an already-used refresh token is treated as theft, which logs that session out. If several requests fail at the same moment, share one refresh call between them ("single-flight").
- **On page load,** call `POST /auth/refresh` to restore the session from the cookie, since the access token lived only in memory.
- **Suspended accounts** get `403 ACCOUNT_SUSPENDED` on login, refresh and every protected endpoint. Show a "contact support" message rather than retrying.
- **Wrong role** gets `403 ROLE_NOT_ALLOWED`. Wrong email or password gets `401 INVALID_CREDENTIALS` (the response deliberately doesn't say which one was wrong).
- **Password rules:** 8–128 characters, at least one letter and one digit. Emails are case-insensitive.
- **Rate limits:** register, login and refresh allow 10 requests per minute per client. Everything else allows 100 per minute. Above the limit you get `429 RATE_LIMITED`.
- **Admin accounts** can't be registered. Use the seeded admin in development.
- Your dev origin must be listed in the backend's `CORS_ORIGINS` (default `http://localhost:5173`). **Decided:** the frontend and API run on the same site (same domain or subdomains, e.g. `app.example.org` + `api.example.org`), so the cookie stays `SameSite=Strict`. Locally, `localhost` with any port counts as the same site.

## "Not found" also means "not yours"

When you ask for something that exists but you may not see (another student's document, a profile the student doesn't share with your company, an unapproved company's public page), the answer is **`404 NOT_FOUND`**, not 403. This way nobody can find out which ids exist. `403` is used only when your **role** can never use the endpoint (`ROLE_NOT_ALLOWED`) or when you are a company member without the needed company role (`FORBIDDEN`).

## Profiles, companies, documents, categories (Phase 4)

Full request/response schemas are in Swagger; this is the map.

| Endpoint                                                                           | Who                                 | Notes                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /categories?type=&search=`                                                    | everyone                            | Active categories, paginated. `type`: `INDUSTRY`, `FOCUS_DOMAIN`, `SKILL`                                                                                                                                        |
| `GET /categories/:id`                                                              | everyone                            |                                                                                                                                                                                                                  |
| `POST /categories`, `PATCH /categories/:id`                                        | admin                               | No delete: set `isActive: false` instead (existing data keeps its reference). Audited                                                                                                                            |
| `GET /students/me/profile`, `PATCH /students/me/profile`                           | student                             | PATCH: omit a field to keep it, `null` to clear it. `profileVisibility`: `PRIVATE` (default) or `VERIFIED_COMPANIES`                                                                                             |
| `PUT /students/me/skills`                                                          | student                             | `{ skillIds: [...] }` replaces the whole list (SKILL category ids)                                                                                                                                               |
| `GET/POST /students/me/achievements`, `PATCH/DELETE /students/me/achievements/:id` | student                             | Max 50; `achievedOn` is `YYYY-MM-DD`, not in the future                                                                                                                                                          |
| `GET /students/:userId/profile`                                                    | company, admin                      | Company: only if APPROVED and the student shares the profile (visibility or an application to that company); otherwise 404                                                                                       |
| `GET /companies/me`                                                                | company                             | My company, its verification status and `myRole` (`OWNER`/`RECRUITER`)                                                                                                                                           |
| `PATCH /companies/me`                                                              | company owner                       | The name is locked once `APPROVED` (`422 BUSINESS_RULE_VIOLATION`)                                                                                                                                               |
| `POST /companies/me/verification-request`                                          | company owner                       | Only after a rejection (`REJECTED` → `PENDING`); new companies are already `PENDING`                                                                                                                             |
| `GET /companies/:id`                                                               | everyone                            | `APPROVED` companies only                                                                                                                                                                                        |
| `GET /admin/companies?verificationStatus=&search=&sort=`                           | admin                               | Verification queue: `?verificationStatus=PENDING` (oldest first by default). `sort`: `name` or `createdAt`                                                                                                       |
| `GET /admin/companies/:id`                                                         | admin                               | Includes members                                                                                                                                                                                                 |
| `POST /admin/companies/:id/verification`                                           | admin                               | `{ decision: "APPROVED" \| "REJECTED", reason? }`; `reason` (5–500 chars) is required when rejecting and shown to the company                                                                                    |
| `POST /documents`                                                                  | student                             | Upload, see below                                                                                                                                                                                                |
| `GET /documents/me`                                                                | student                             | My documents, newest first                                                                                                                                                                                       |
| `GET /documents/:id/download`                                                      | owner, approved company with access | The raw file (not JSON), `Content-Disposition: attachment`                                                                                                                                                       |
| `PUT /documents/:id/file`                                                          | owner                               | Replace the file; id and type stay the same. **Exception: CVs are never overwritten**: replacing a CV creates a new CV document (new `id` in the response, counts toward the 20) and the old one stays as it was |
| `DELETE /documents/:id`                                                            | owner                               | 204. A CV attached to an active application (not `WITHDRAWN`/`REJECTED`) can't be deleted: `409 DOCUMENT_IN_USE`                                                                                                 |

## Opportunities (Phase 5)

| Endpoint                                                 | Who      | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /opportunities`                                     | everyone | Search **published** listings. Filters (combine with AND): `q` (every word must appear in title, description or location), `type`, `focusDomainId`, `skillId`, `location` (part, case-insensitive), `isRemote=true\|false`, `companyId`, `deadlineAfter`, `deadlineBefore` (ISO date-time). Listings past their deadline are hidden unless `includeExpired=true`. `sort`: `publishedAt` (default, newest first), `deadline`, `title` |
| `GET /opportunities/:id`                                 | everyone | Published listings only (others 404), including ones past their deadline                                                                                                                                                                                                                                                                                                                                                             |
| `GET /companies/me/opportunities?status=`                | company  | My company's listings in every status. `sort`: `createdAt` (default), `deadline`, `title`                                                                                                                                                                                                                                                                                                                                            |
| `POST /companies/me/opportunities`                       | company  | Creates a `DRAFT`. Pending companies may prepare drafts                                                                                                                                                                                                                                                                                                                                                                              |
| `GET /companies/me/opportunities/:id`                    | company  |                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `PATCH /companies/me/opportunities/:id`                  | company  | While `DRAFT`, `REJECTED` or `PUBLISHED`. `skillIds` replaces the whole list                                                                                                                                                                                                                                                                                                                                                         |
| `POST /companies/me/opportunities/:id/publish`           | company  | `DRAFT` → `PUBLISHED`. `403 COMPANY_NOT_APPROVED` until the company is approved (BR-02); the deadline must still be ahead                                                                                                                                                                                                                                                                                                            |
| `POST /companies/me/opportunities/:id/close`             | company  | `PUBLISHED` → `CLOSED` (final)                                                                                                                                                                                                                                                                                                                                                                                                       |
| `POST /companies/me/opportunities/:id/draft`             | company  | `REJECTED` → `DRAFT`, after an admin took the listing down; fix it, then publish again                                                                                                                                                                                                                                                                                                                                               |
| `DELETE /companies/me/opportunities/:id`                 | company  | Drafts only (`422` otherwise: close it instead)                                                                                                                                                                                                                                                                                                                                                                                      |
| `GET /students/me/saved-opportunities`                   | student  | Newest saves first; items may be `CLOSED` or past their deadline by now                                                                                                                                                                                                                                                                                                                                                              |
| `PUT /students/me/saved-opportunities/:opportunityId`    | student  | 204; saving twice is fine. Published listings only, max 200                                                                                                                                                                                                                                                                                                                                                                          |
| `DELETE /students/me/saved-opportunities/:opportunityId` | student  | 204; removing something not saved is fine                                                                                                                                                                                                                                                                                                                                                                                            |

**Listing fields:** `deadline` is an ISO date-time and must be in the future. `location` is required unless `isRemote: true`. `focusDomainId` is a `FOCUS_DOMAIN` category and `skillIds` are `SKILL` categories (max 15). Responses carry `company { id, name }`, `focusDomain` and `skills` as `{ id, name, slug }`, and **`isOpen`**: `true` when the listing is published and its deadline is still ahead (only then will "Apply" work, BR-03). Both company owners and recruiters manage listings.

## Applications, notifications, recommendations (Phase 6)

| Endpoint                                                      | Who      | Notes                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /students/me/applications`                              | student  | `{ opportunityId, cvDocumentId, coverLetter? }`. **A CV is required** (FR-25; `400 VALIDATION_FAILED` on `cvDocumentId` if missing or not one of your `CV` documents). Only listings with `isOpen: true` (`422 OPPORTUNITY_NOT_OPEN`); once per listing, also after withdrawing (`409 APPLICATION_DUPLICATE`). The application is locked to that exact CV |
| `GET /students/me/applications?status=&sort=`                 | student  | `sort`: `createdAt` (default, newest first) or `updatedAt`. Each item has the listing summary and `canWithdraw`                                                                                                                                                                                                                                           |
| `GET /students/me/applications/:id`                           | student  | Plus `history` (oldest first, with company notes)                                                                                                                                                                                                                                                                                                         |
| `POST /students/me/applications/:id/withdraw`                 | student  | Final                                                                                                                                                                                                                                                                                                                                                     |
| `GET /companies/me/applications?opportunityId=&status=&sort=` | company  | Applicants to my listings: name, headline, cover letter, `allowedNextStatuses`                                                                                                                                                                                                                                                                            |
| `GET /companies/me/applications/:id`                          | company  | Plus `history`                                                                                                                                                                                                                                                                                                                                            |
| `POST /companies/me/applications/:id/status`                  | company  | `{ status, note? }`, `status` one of `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `SELECTED`; follow `allowedNextStatuses` (`422 INVALID_STATUS_TRANSITION` otherwise). The note is shown to the student                                                                                                                                                    |
| `GET /companies/me/applications/:id/cv`                       | company  | The exact CV the student applied with, as a file, while the application is active                                                                                                                                                                                                                                                                         |
| `GET /students/:userId/profile`                               | company  | Also works for applicants with a `PRIVATE` profile, while their application is active                                                                                                                                                                                                                                                                     |
| `GET /notifications?unreadOnly=`                              | everyone | Mine, newest first                                                                                                                                                                                                                                                                                                                                        |
| `GET /notifications/unread-count`                             | everyone | `{ unread }` for the bell badge                                                                                                                                                                                                                                                                                                                           |
| `POST /notifications/:id/read`                                | everyone | 204, idempotent                                                                                                                                                                                                                                                                                                                                           |
| `POST /notifications/read-all`                                | everyone | `{ updated }`                                                                                                                                                                                                                                                                                                                                             |
| `GET /students/me/recommendations?limit=`                     | student  | Up to 50 (default 10), best first: `{ opportunity, score, reasons: [{ code, message }] }`. Empty until the student sets a focus domain or skills                                                                                                                                                                                                          |

There is no live push yet: poll `/notifications/unread-count` (e.g. every 30–60 s, and when the tab regains focus).

## Admin, reports, audit (Phase 7)

Every `/admin/*` route is for admins only (`403 ROLE_NOT_ALLOWED` otherwise).

| Endpoint                                                                     | Who              | Notes                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/dashboard`                                                       | admin            | `{ students, companies { total, pendingVerification }, openOpportunities, applications { total, byStatus }, pendingReports }`                                                                                                                                                                                                                                              |
| `GET /admin/users?email=&role=&status=&sort=`                                | admin            | `email` matches part of the address, case-insensitive. `sort`: `createdAt` (default, newest first), `email`, `lastLoginAt`                                                                                                                                                                                                                                                 |
| `GET /admin/users/:id`                                                       | admin            |                                                                                                                                                                                                                                                                                                                                                                            |
| `POST /admin/users/:id/suspend`                                              | admin            | `{ reason }` (5–500). `ACTIVE` → `SUSPENDED`: blocked on the next request and signed out everywhere (BR-08). Admins can't be suspended (`422 BUSINESS_RULE_VIOLATION`). Audited                                                                                                                                                                                            |
| `POST /admin/users/:id/restore`                                              | admin            | `SUSPENDED` → `ACTIVE`. The user logs in again. Audited                                                                                                                                                                                                                                                                                                                    |
| `GET /admin/opportunities?status=&companyId=&title=&sort=`                   | admin            | Listings in any status. `sort`: `createdAt` (default), `deadline`, `title`                                                                                                                                                                                                                                                                                                 |
| `GET /admin/opportunities/:id`                                               | admin            | Any status                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /admin/opportunities/:id/moderation`                                   | admin            | `{ action, reason }`. `TAKE_DOWN`: `PUBLISHED` → `REJECTED` (hidden; the company can rework it). `CLOSE`: `PUBLISHED` → `CLOSED` (final). Nothing is deleted. The company is notified with the reason. Audited                                                                                                                                                             |
| `POST /reports`                                                              | student, company | `{ targetType: OPPORTUNITY \| USER, targetId, reason }` (reason 10–1000). Published listings and existing users only (`404` otherwise); not yourself (`422`); one pending report per target (`409 CONFLICT`). Admins are notified                                                                                                                                          |
| `GET /reports/mine`                                                          | student, company | Newest first, with `status` and the admin's `resolutionNote`                                                                                                                                                                                                                                                                                                               |
| `GET /admin/reports?status=&targetType=&sort=`                               | admin            | Queue, oldest first by default. Each item has `reporterUserId`, `handledByUserId` and `target { type, id, label, status }` (`label` = listing title or user email; `null` if gone)                                                                                                                                                                                         |
| `GET /admin/reports/:id`                                                     | admin            |                                                                                                                                                                                                                                                                                                                                                                            |
| `POST /admin/reports/:id/status`                                             | admin            | `{ status, note? }`: `UNDER_REVIEW`, then `RESOLVED` or `REJECTED` (final; `note` 5–500 required and shown to the reporter, who is notified). Acting on the target is separate (moderation or suspension). Every move is audited                                                                                                                                           |
| `GET /admin/audit-logs?actorUserId=&action=&targetType=&targetId=&from=&to=` | admin            | Newest first. Every admin write action (BR-06). `action` is the event name: `company.verified`, `company.rejected`, `user.suspended`, `user.restored`, `opportunity.moderated`, `report.status_changed` (every move, `metadata` `from`/`to`/`note`), `category.created`, `category.updated`. `metadata` holds the reason, note, new status or changed fields (all strings) |

## File uploads

- `multipart/form-data` with the file in the field **`file`**. For `POST /documents` also send the text field **`type`**.
- Maximum **5 MB** (`413 FILE_TOO_LARGE`), at most **20 documents** per student (`422 BUSINESS_RULE_VIOLATION`).
- Allowed types per document type (`415 FILE_TYPE_NOT_ALLOWED` otherwise):

  | Type            | Allowed              |
  | --------------- | -------------------- |
  | `CV`            | PDF, DOCX            |
  | `CERTIFICATE`   | PDF, PNG, JPEG       |
  | `SUPPORTING`    | PDF, PNG, JPEG, DOCX |
  | `PROFILE_PHOTO` | PNG, JPEG, WebP      |

- The server checks the file's **real content** (its first bytes), and it must match the MIME type the browser sends. Renaming `virus.exe` to `cv.pdf` is rejected. Old `.doc` files are not accepted; ask users to save as PDF or DOCX.
- Files are never public URLs. Download them through `GET /documents/:id/download` with the access token. In the browser, fetch it as a blob and offer a save link.

## Shared values

Roles, statuses and allowed status transitions: [shared-values.md](shared-values.md).
