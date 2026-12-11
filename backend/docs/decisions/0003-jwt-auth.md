# ADR 0003: JWT access token + httpOnly refresh cookie, argon2id passwords

- **Status:** Accepted, implemented in Phase 3
- **Date:** 2026-12-11

## Context

The frontend is a separate single-page app. We need stateless request authentication that scales horizontally, the ability to log users out and cut off suspended accounts, and protection of tokens against XSS.

## Decision

- **Passwords:** argon2id (`argon2` package) behind the `PasswordHasher` interface.
- **Access token:** a short-lived JWT (15 min, `JWT_ACCESS_SECRET`), returned in the response body and sent as `Authorization: Bearer`. Claims: `sub` (user id) and `role` only.
- **Refresh token:** a JWT (7 days, a separate `JWT_REFRESH_SECRET`) in an **httpOnly, Secure (in production), SameSite** cookie scoped to the auth path. JavaScript cannot read it.
- **Rotation:** each refresh issues a new refresh token and invalidates the old one, which is tracked server-side by a token id/hash. Reusing an old token revokes the session. Logout revokes it too.
- **Account status is re-checked on every request** (`AccountActiveGuard`), so a suspension takes effect immediately and not after the token expires (BR-08).
- Admins are seeded only and never self-registered (BR-09).
- **Custom guards instead of Passport:** `JwtAuthGuard` (token) → `AccountActiveGuard` (account) → `RolesGuard` (role), registered globally in that order. With a single JWT strategy, Passport would only add indirection.
- Login always runs argon2 (against a dummy hash for unknown emails), so response time doesn't reveal which emails exist.

## Consequences

- ✅ No session lookup on every request (only the account-status check), and the access token is short-lived.
- ✅ A stolen access token stops working within 15 minutes, and the refresh token is out of reach of XSS.
- ⚠️ The backend needs storage for refresh-token ids or hashes (added to `docs/db-requirements.md` in Phase 3).
- ⚠️ Cross-site cookie setups (frontend and API on different sites) need `SameSite=None; Secure` and a correct CORS allow-list. This is documented when deploying.
- Rejected: **tokens in localStorage** (readable by XSS), **server sessions only** (sticky sessions or a shared store from day one), and **bcrypt** (argon2id is the current OWASP first choice and installs fine on our platforms).
