# Contributing to IndusReady (backend)

Run all commands inside `backend/`.

## Branches

The team shares one repository. Each member works on **their own branch**, and `main` holds the full
system (see the [root README](../README.md)):

```
main        ← full system. Changes only through pull requests, with one reviewer.
  ├─ backend    ← this folder (backend/). Owned by the backend developer.
  ├─ frontend   ← frontend/
  └─ database   ← database/
```

1. Work on `backend` (short-lived `feature/<area>-<name>` branches merged into `backend` locally are fine).
2. Commit in small steps and push `backend`.
3. To update `main`, open a pull request **from `backend` into `main`**. One reviewer must approve, and
   the Backend CI workflow (lint, build, tests) must pass.
4. Only change files under `backend/` and the shared `docs/`; never another member's folder.

Never push directly to `main`, and never force-push `main` or a shared branch.

## Commit messages: Conventional Commits

Format: `<type>(optional scope): <short summary in the imperative>`

| Type       | Use for                              | Example                                                   |
| ---------- | ------------------------------------ | --------------------------------------------------------- |
| `feat`     | A new feature                        | `feat(auth): add refresh token rotation`                  |
| `fix`      | A bug fix                            | `fix(applications): block duplicate applications (BR-04)` |
| `docs`     | Documentation only                   | `docs: document error codes for frontend`                 |
| `refactor` | Code change with no behaviour change | `refactor(opportunities): extract search service`         |
| `test`     | Adding or fixing tests               | `test(companies): cover verification rules`               |
| `chore`    | Tooling, dependencies, config        | `chore: bump nestjs to 12.7`                              |
| `ci`       | CI workflow changes                  | `ci: cache npm in workflow`                               |

A `commit-msg` hook (commitlint) rejects messages that don't follow this format. A `pre-commit` hook runs ESLint and Prettier on staged files.

## Pull request checklist

The PR template lists it; in short: lint, build and tests pass; Swagger updated for changed endpoints; docs updated if shared values, endpoints or DB needs changed; no secrets.

## Secrets and data

- **Never commit `.env`** or any real secret. Only `.env.example` (with placeholders) is committed.
- Use only **synthetic** data in seeds and tests; never real student or company data.
