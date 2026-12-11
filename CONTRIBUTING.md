# Contributing to IndusReady (backend)

## Branches

```
main       ← stable, demo-ready. Only receives merges from develop.
  └─ develop   ← integration branch. All work is merged here first.
       ├─ feature/<area>-<short-name>   e.g. feature/auth-refresh-token
       ├─ fix/<area>-<short-name>       e.g. fix/applications-duplicate-check
       └─ docs/<short-name>             e.g. docs/api-error-codes
```

1. Start from an up-to-date `develop`: `git switch develop && git pull`
2. Create your branch: `git switch -c feature/opportunities-search`
3. Commit in small steps; push; open a pull request **into `develop`**.
4. At least **one reviewer** must approve before merging. CI (lint, build, tests) must pass.
5. `develop` is merged into `main` at the end of each sprint or for a demo.

Never force-push to `main` or `develop`.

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
