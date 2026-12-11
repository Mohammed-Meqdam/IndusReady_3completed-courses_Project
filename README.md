# IndusReady_3completed-courses_Project
University coursework project built by a team of 4 students (semester 1, 2026/2027). IndusReady Platform (IRP) is one system built for three courses: Software Engineering (CCC2143), Database Management Systems (CCC2133) and Web Design &amp; Development (CDE2223): stakeholder requirements, UML, ER/EER design, a MySQL schema and a tested web app.

# IndusReady

IndusReady is an internship and career-readiness platform: **students** build profiles and apply to
internships and entry-level jobs, **companies** publish listings and manage applicants, and
**administrators** verify companies and moderate the platform.

## Repository layout

| Folder      | What                                                                                              | Owner              |
| ----------- | ------------------------------------------------------------------------------------------------- | ------------------ |
| `backend/`  | REST API (NestJS, TypeScript). Setup and commands: [`backend/README.md`](backend/README.md)       | Backend developer  |
| `frontend/` | Web app                                                                                           | Frontend developer |
| `database/` | Database schema and scripts                                                                       | Database developer |
| `docs/`     | Team documents shared by everyone (see below)                                                     | Everyone           |
| `.github/`  | CI workflows (one per part, each runs only when its folder changes) and the pull request template | Everyone           |

Team documents in [`docs/`](docs/):

- [`frontend-quickstart.md`](docs/frontend-quickstart.md): run the API locally, demo accounts, auth flow, error format
- [`api-conventions.md`](docs/api-conventions.md) and [`openapi.json`](docs/openapi.json): the API contract
- [`shared-values.md`](docs/shared-values.md): roles, statuses and transitions used by every part
- [`db-requirements.md`](docs/db-requirements.md): what the backend needs from the database
- [`handoff-checklist.md`](docs/handoff-checklist.md): what each part gives and needs, per phase
- [`manual-test-script.md`](docs/manual-test-script.md): acceptance run with pass/fail columns

## Branch rules

- **Each member works on their own branch**: `backend`, `frontend` or `database`, and changes only their
  own folder (plus the shared `docs/` when a handoff needs it).
- **`main` holds the full system** and changes **only through pull requests** from a member branch, with
  **one reviewer's approval** and passing CI. Nobody pushes to `main` directly.
- Never force-push `main` or another member's branch. Never commit `.env` files or real personal data.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `docs: …`).
