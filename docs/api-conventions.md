# API conventions (for the frontend)

> Audience: the frontend developer. The live, always-current contract is Swagger at
> **`http://localhost:3000/api/docs`**. This page explains the rules that apply to every endpoint.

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

The catalogue lives in `src/common/errors/error-codes.ts`. Codes are never renamed or reused: new situations get new codes. Each endpoint in Swagger lists the codes it can return.

| Code                        | HTTP | Default message                                 |
| --------------------------- | ---- | ----------------------------------------------- |
| `VALIDATION_FAILED`         | 400  | Request validation failed                       |
| `BAD_REQUEST`               | 400  | Bad request                                     |
| `MALFORMED_JSON`            | 400  | Request body is not valid JSON                  |
| `UNAUTHENTICATED`           | 401  | Authentication required                         |
| `INVALID_CREDENTIALS`       | 401  | Email or password is wrong                      |
| `TOKEN_INVALID`             | 401  | Token is invalid or expired                     |
| `FORBIDDEN`                 | 403  | You are not allowed to do this                  |
| `ACCOUNT_SUSPENDED`         | 403  | This account is suspended                       |
| `ROLE_NOT_ALLOWED`          | 403  | Your role cannot use this function              |
| `NOT_RESOURCE_OWNER`        | 403  | You can only manage your own resources          |
| `COMPANY_NOT_APPROVED`      | 403  | Your company must be approved before publishing |
| `NOT_FOUND`                 | 404  | Resource not found                              |
| `ROUTE_NOT_FOUND`           | 404  | Route not found                                 |
| `CONFLICT`                  | 409  | Conflict with the current state                 |
| `EMAIL_ALREADY_REGISTERED`  | 409  | An account with this email already exists       |
| `APPLICATION_DUPLICATE`     | 409  | You have already applied to this opportunity    |
| `PAYLOAD_TOO_LARGE`         | 413  | Request is too large                            |
| `FILE_TOO_LARGE`            | 413  | File is too large                               |
| `FILE_TYPE_NOT_ALLOWED`     | 415  | This file type is not allowed                   |
| `BUSINESS_RULE_VIOLATION`   | 422  | The request breaks a business rule              |
| `INVALID_STATUS_TRANSITION` | 422  | This status change is not allowed               |
| `OPPORTUNITY_NOT_OPEN`      | 422  | This opportunity is not accepting applications  |
| `RATE_LIMITED`              | 429  | Too many requests                               |
| `INTERNAL_ERROR`            | 500  | Something went wrong on our side                |
| `SERVICE_UNAVAILABLE`       | 503  | Service temporarily unavailable                 |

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

When the backend runs with `DATA_SOURCE=memory`, it loads synthetic demo accounts at startup (all with password `Demo@12345`). Run `npm run seed` in the backend folder to list them: one admin, three students (one suspended), an approved company and a pending company, plus sample listings. The data resets on every restart. IDs are fixed, e.g. the published "Backend Developer Intern" listing is always `00000000-0000-4000-8000-000000000041`.

## Authentication

Every endpoint requires a logged-in user **unless Swagger shows no lock icon** (public endpoints: register, login, refresh, logout, health and, later, public listings).

| Endpoint                      | Body                                                               | Result                                                             |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `POST /auth/register/student` | `{ email, password, firstName, lastName }`                         | 201 + login result                                                 |
| `POST /auth/register/company` | `{ email, password, companyName, industry?, website?, location? }` | 201 + login result. The company starts with verification `PENDING` |
| `POST /auth/login`            | `{ email, password }`                                              | 200 + login result                                                 |
| `POST /auth/refresh`          | (none; uses the cookie)                                            | 200 + login result with a **new** cookie                           |
| `POST /auth/logout`           | (none; uses the cookie)                                            | 204, cookie cleared                                                |
| `GET /auth/me`                | (none)                                                             | 200 + the account                                                  |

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

- **Access token** (15 min): keep it **in memory** (a variable or store), not in localStorage. Send it as `Authorization: Bearer <token>`. Use `user.role` to choose the dashboard.
- **Refresh token** (7 days): the server sets it as an **httpOnly cookie** (`refresh_token`, path `/api/v1/auth`). JavaScript can't read it, and it's sent only to the auth endpoints. Every fetch to `/auth/*` must include credentials: `fetch(url, { credentials: 'include' })` or axios `withCredentials: true`.
- **When a request returns 401** (`TOKEN_INVALID` or `UNAUTHENTICATED`), call `POST /auth/refresh` once, then retry the request. If refresh also returns 401, send the user to the login page.
- **Refresh only once at a time.** Each refresh rotates the cookie, and presenting an already-used refresh token is treated as theft, which logs that session out. If several requests fail at the same moment, share one refresh call between them ("single-flight").
- **On page load,** call `POST /auth/refresh` to restore the session from the cookie, since the access token lived only in memory.
- **Suspended accounts** get `403 ACCOUNT_SUSPENDED` on login, refresh and every protected endpoint. Show a "contact support" message rather than retrying.
- **Wrong role** gets `403 ROLE_NOT_ALLOWED`. Wrong email or password gets `401 INVALID_CREDENTIALS` (the response deliberately doesn't say which one was wrong).
- **Password rules:** 8–128 characters, at least one letter and one digit. Emails are case-insensitive.
- **Rate limits:** register, login and refresh allow 10 requests per minute per client. Everything else allows 100 per minute. Above the limit you get `429 RATE_LIMITED`.
- **Admin accounts** can't be registered. Use the seeded admin in development.
- Your dev origin must be listed in the backend's `CORS_ORIGINS` (default `http://localhost:5173`). With the default `AUTH_COOKIE_SAMESITE=strict`, the frontend and API must be on the same site (`localhost` with any port works).

## File uploads

- `multipart/form-data`, field name documented per endpoint in Swagger.
- Maximum **5 MB**. Allowed types are checked by the file's real content, not only its extension (details per document type in Phase 4).
- Files are never public URLs. Download them through authenticated endpoints.

## Shared values

Roles, statuses and allowed status transitions: [shared-values.md](shared-values.md).
