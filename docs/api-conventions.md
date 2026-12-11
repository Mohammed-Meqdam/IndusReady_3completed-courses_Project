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

- `error.code` is a **stable string**. Use it, not `message`, to decide what to show the user. That also makes translation into other languages easy. The full catalogue of codes will be listed here in Phase 2.
- `requestId` is also returned in the `X-Request-Id` header. Include it in bug reports so the backend can find the matching logs.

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

> The envelopes above are introduced in Phase 2. Until then, `/health` returns its plain body.

## Pagination, sorting, filtering

- `?page=1&limit=20` (default 20, **max 100**)
- `?sort=createdAt:desc` (field `:asc|desc`)
- Filters are named query parameters, e.g. `/opportunities?type=INTERNSHIP&location=Cairo&q=react`

## Authentication

- **Access token** (JWT, 15 min): returned in the login response body. Send it as `Authorization: Bearer <token>`.
- **Refresh token** (7 days): set by the server as an **httpOnly cookie**, so JavaScript cannot read it. Call `POST /api/v1/auth/refresh` with `credentials: 'include'` (fetch) / `withCredentials: true` (axios) to get a new access token.
- The login response includes `user: { id, email, role, status }` so you can pick the right dashboard (`STUDENT`, `COMPANY`, `ADMIN`).
- Your dev origin must be listed in the backend's `CORS_ORIGINS` (default `http://localhost:5173`).

## File uploads

- `multipart/form-data`, field name documented per endpoint in Swagger.
- Maximum **5 MB**. Allowed types are checked by the file's real content, not only its extension (details per document type in Phase 4).
- Files are never public URLs. Download them through authenticated endpoints.

## Shared values

Roles, statuses and allowed status transitions: [shared-values.md](shared-values.md).
