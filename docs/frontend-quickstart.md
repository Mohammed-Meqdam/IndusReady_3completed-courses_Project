# Frontend quickstart

> Audience: the frontend developer. This page gets the API running on your machine and
> explains the few rules you need on day one. Full details: [`api-conventions.md`](api-conventions.md);
> values such as statuses and roles: [`shared-values.md`](shared-values.md).

## 1. Run the API locally

You need **Node.js 24** and **npm 10+**.

```bash
git clone https://github.com/Mohammed-Meqdam/IndusReady_3completed-courses_Project.git
cd IndusReady_3completed-courses_Project/backend   # use the main branch, or fetch the backend branch
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Open `.env` and set two different random values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

If your frontend dev server doesn't run on `http://localhost:5173`, add its origin to `CORS_ORIGINS` (comma-separated, no wildcards). Then start the API:

```bash
npm run start:dev
```

It prints `API ready at http://localhost:3000/api/v1`. If a setting is missing or invalid, it refuses to start and lists each problem.

There is **no database yet**: the API keeps data in memory and loads demo data at startup. **Every restart resets all data**, including accounts you registered.

## 2. Addresses

| What                       | URL                                   |
| -------------------------- | ------------------------------------- |
| Base URL for API calls     | `http://localhost:3000/api/v1`        |
| Swagger UI (try endpoints) | `http://localhost:3000/api/docs`      |
| OpenAPI file (for codegen) | `docs/openapi.json` in the repository |
| Health check               | `http://localhost:3000/api/v1/health` |

Swagger is the contract: every endpoint, body, response and error code is listed there. `docs/openapi.json` is the same document as a file, so you can generate a typed client from it. The backend regenerates it with `npm run openapi:export` whenever an endpoint changes.

**Trying a protected endpoint in Swagger:** call `POST /auth/login`, copy `data.accessToken` from the response, click **Authorize** (top right), paste the token (without `Bearer`) and confirm. The token lasts 15 minutes; log in again when you get `401`.

## 3. Demo accounts

Every demo account uses the password **`Demo@12345`**. Run `npm run seed` in the `backend/` folder to print this list.

| Role    | Email                           | State                                                       |
| ------- | ------------------------------- | ----------------------------------------------------------- |
| Admin   | `admin@indusready.test`         | The only admin. Admins can't register                       |
| Student | `amina.student@indusready.test` | Software engineering; has a CV and one application          |
| Student | `omar.student@indusready.test`  | Data science; `PRIVATE` profile; sent one open report       |
| Student | `lina.student@indusready.test`  | **Suspended**: login returns `403 ACCOUNT_SUSPENDED`        |
| Company | `hr@brightpath.test`            | Brightpath Software, **approved**; owns the sample listings |
| Company | `hr@orbit-robotics.test`        | Orbit Robotics, **pending** verification: can't publish yet |

Useful fixed ids: the published listing "Backend Developer Intern (Node.js)" is always `00000000-0000-4000-8000-000000000041`, and "Junior Data Analyst" is `…000042`. All demo data is synthetic (`.test` addresses can't receive mail).

## 4. Auth flow

1. **Register or log in:** `POST /auth/register/student`, `POST /auth/register/company` or `POST /auth/login`. The response `data` holds `accessToken`, `expiresIn` (seconds) and `user` (with `role`, which picks the dashboard). The server also sets an **httpOnly cookie** `refresh_token`.
2. **Call the API** with the header `Authorization: Bearer <accessToken>`. Keep the token **in memory only** (state, not localStorage or sessionStorage).
3. **Send every request with credentials** (`fetch(..., { credentials: 'include' })`, axios `withCredentials: true`), so the browser sends the refresh cookie to `/auth/*`.
4. **On `401`**, call `POST /auth/refresh` (no body) **once**, store the new access token, and retry. If refresh also fails, go to the login page. When several requests fail together, share one refresh call between them: reusing an old refresh cookie is treated as theft and logs the session out.
5. **On page load**, call `POST /auth/refresh` to restore the session (the access token was only in memory).
6. **Log out** with `POST /auth/logout` (clears the cookie), then drop the access token.

`403 ACCOUNT_SUSPENDED`: show "your account is suspended, contact support"; don't retry. `403 ROLE_NOT_ALLOWED`: the page isn't for this role. Login, register and refresh allow 10 requests per minute (`429 RATE_LIMITED` above that).

## 5. Response and error format

Success:

```json
{ "success": true, "data": { "id": "…" } }
```

Lists put the array in `data` and paging in `meta`:

```json
{
  "success": true,
  "data": [{ "id": "…" }],
  "meta": { "page": 1, "limit": 20, "total": 3, "totalPages": 1 }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [{ "field": "email", "message": "email must be an email" }]
  },
  "requestId": "6f1c2e0a-…"
}
```

- Decide what to show from **`error.code`** (stable), never from `message` (English text for developers).
- `details` lists field problems on `VALIDATION_FAILED`: show each next to its form field.
- `404` also means "exists but not yours"; there's no separate "forbidden" for hidden things.
- Quote the `requestId` (also in the `X-Request-Id` header) in bug reports.

The full error code table is in [`api-conventions.md`](api-conventions.md#error-codes).

## 6. Notifications

There is no live push yet. Poll `GET /notifications/unread-count` every 30–60 seconds and when the tab regains focus.

## 7. When something looks wrong

Check the API terminal for the log line with the same `requestId`, and send the backend developer the request, the response and that id.
