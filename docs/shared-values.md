# Shared values (for frontend and database)

> Audience: frontend and database teammates. These exact strings (UPPER_SNAKE_CASE) are used in
> the API, in the database and in the UI. The backend's single source of truth will be
> `src/shared/constants` (Phase 2). **If you need a new value, ask the backend developer first**
> so all three layers stay in sync.

## Roles

| Value     | Who                                                           |
| --------- | ------------------------------------------------------------- |
| `STUDENT` | Student building a profile and applying                       |
| `COMPANY` | Company representative publishing opportunities               |
| `ADMIN`   | Platform administrator (never created by public registration) |

## Account status

| Value                  | Meaning                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `ACTIVE`               | Can use the platform                                       |
| `PENDING_VERIFICATION` | Registered, waiting for a verification step                |
| `SUSPENDED`            | Blocked by an admin; cannot use any authenticated function |

## Company verification status

`PENDING`, `APPROVED`, `REJECTED`. A company must be `APPROVED` to publish live opportunities.

## Opportunity type

`INTERNSHIP`, `ENTRY_LEVEL_JOB`

## Opportunity status

`DRAFT`, `PENDING`, `PUBLISHED`, `CLOSED`, `REJECTED`

Allowed transitions (draft; finalised in Phase 2 / Phase 5):

| From        | To                               |
| ----------- | -------------------------------- |
| `DRAFT`     | `PENDING`, `PUBLISHED`*          |
| `PENDING`   | `PUBLISHED`, `REJECTED`, `DRAFT` |
| `PUBLISHED` | `CLOSED`                         |
| `REJECTED`  | `DRAFT`                          |
| `CLOSED`    | (final)                          |

\* Direct publish only if the company is `APPROVED` and listing moderation is not required. Whether admins pre-approve listings is an **open decision** for the Scrum coordinator.

## Application status

`SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `SELECTED`, `WITHDRAWN`

Allowed transitions (draft; finalised in Phase 6):

| From                                | To                         | By      |
| ----------------------------------- | -------------------------- | ------- |
| `SUBMITTED`                         | `UNDER_REVIEW`, `REJECTED` | Company |
| `SUBMITTED`                         | `WITHDRAWN`                | Student |
| `UNDER_REVIEW`                      | `SHORTLISTED`, `REJECTED`  | Company |
| `UNDER_REVIEW`                      | `WITHDRAWN`                | Student |
| `SHORTLISTED`                       | `SELECTED`, `REJECTED`     | Company |
| `SHORTLISTED`                       | `WITHDRAWN`                | Student |
| `REJECTED`, `SELECTED`, `WITHDRAWN` | (final)                    |         |

## Document type

`CV`, `CERTIFICATE`, `SUPPORTING`, `PROFILE_PHOTO`

## Report status

`OPEN`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED`
