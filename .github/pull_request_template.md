## Summary

<!-- What does this PR change, and why? -->

## Linked task / requirement

<!-- e.g. Sprint 2 task #14, FR-07, BR-04 -->

## How it was tested

<!-- Unit tests, e2e tests, manual steps (Swagger / REST client) -->

## Checklist

For backend changes (run inside `backend/`):

- [ ] `npm run lint` passes
- [ ] `npm run build` passes
- [ ] `npm test` and `npm run test:e2e` pass
- [ ] Swagger decorators added/updated for every changed endpoint
- [ ] Team docs in the root `docs/` updated (`shared-values.md`, `api-conventions.md`, `db-requirements.md`, `openapi.json` via `npm run openapi:export`) if a shared value, endpoint or DB need changed
- [ ] No secrets, `.env` files or real personal data committed
- [ ] Business rules enforced on the server (not only in the UI)
