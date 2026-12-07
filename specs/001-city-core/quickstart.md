# Quickstart & Validation Guide: City Core & Company Management

**Feature**: `001-city-core` | **Plan**: [plan.md](plan.md)

This guide describes how to run the feature and prove it works end to end. The commands below are
the ones the implementation MUST provide; they do not exist until the setup tasks are done. Keep
this file in sync with the real scripts.

## Prerequisites

- Node.js 26 (current active LTS; see `.nvmrc`) and pnpm at the version in the root
  `package.json` `packageManager` field (installed on its own: Node.js 26 has no Corepack).
- Docker usable by your user (Testcontainers starts PostgreSQL for the integration tests).
- Docker with Compose.
- A copy of `.env.example` saved as `.env` (database URL, object storage endpoint and keys, web app
  origin, API port). `.env` is never committed.

## Setup

```bash
pnpm install
docker compose up -d                     # PostgreSQL + MinIO
pnpm --filter api prisma migrate dev     # apply migrations
pnpm --filter api owner:create           # interactive: email, display name, password
pnpm dev                                 # web on :3000, api on :4000 (proxied at /api)
```

`owner:create` refuses to run when an owner already exists. A forgotten password is replaced with
`pnpm --filter api owner:reset-password`, which also signs out every session. Both commands build
the API first and read `DATABASE_URL` from the environment or the root `.env`.

End-to-end tests (`pnpm test:e2e`) run on ports 3100 (web) and 4100 (API) against a separate
database named `<DATABASE_URL database>_e2e`, recreated with a test owner on every run, so they can
run while `pnpm dev` is up and never touch development data. Install the browser once with
`pnpm --filter web exec playwright install chromium`.

## Automated checks

```bash
pnpm lint
pnpm typecheck
pnpm test                                # unit tests (all packages)
pnpm test:integration                    # API + PostgreSQL in a disposable container
pnpm --filter api test:integration -- authz   # authorization and tenant isolation suite only
pnpm test:e2e                            # Playwright journeys + axe accessibility checks
pnpm build
```

Run a single test file: `pnpm --filter <package> vitest run <path-to-test-file>`.

## Validation scenarios

Each scenario maps to the spec. Expected outcomes refer to [spec.md](spec.md),
[data-model.md](data-model.md), and [contracts/openapi.yaml](contracts/openapi.yaml).

| # | Scenario | Expected outcome | Spec |
|---|----------|------------------|------|
| 1 | Open `/` signed out | Redirected to sign-in; `GET /api/city` returns `401` | US1-1, FR-001 |
| 2 | Sign in with no companies | Empty city with guidance to create the first company | US1-2 |
| 3 | Try to create an account through the API | No such endpoint (`404`) | FR-005 |
| 4 | Create a company with only a name | `201`; building appears on plot 0; one `COMPANY_CREATED` audit entry | US2-1, FR-011, FR-033 |
| 5 | Create with an empty name, then with a duplicate name ("  My Channel" vs "my channel") | `400` with field error; `409`; nothing created | US2-2, FR-015 |
| 6 | Create with `initialStatus: PAUSED` | Building shows paused appearance and label "Paused" | US2-3, FR-008 |
| 7 | Restart the API (`docker compose restart` and the dev server) | Companies, plots, and audit entries unchanged | US2-5, SC-004 |
| 8 | Select a building with the mouse, then with the keyboard only | Company page opens; unavailable sections show "not available yet" | US3, FR-029, SC-007 |
| 9 | Edit the same company in two tabs and save both | Second save returns `409`; UI asks to reload; no overwrite | FR-019 |
| 10 | Pause → reactivate → archive (with confirmation) → restore | Statuses follow the lifecycle table; restored company is `PAUSED` on its original plot | US4, FR-023, FR-011 |
| 11 | Request `pause` on an archived company | `409`; status unchanged | US4-6 |
| 12 | Open the archived companies view and an archived company's page | Listed; page is read-only with a restore option | FR-027 |
| 13 | Check the overview with 2 active, 1 paused, 1 archived | Counts 2 / 1 / 1; production metrics shown as unavailable | US5, FR-031, FR-032 |
| 14 | Upload a 3 MB PNG, then an SVG, then a valid 500 KB PNG | `413`; `415`; logo shown and audit entry written | Edge cases, R11 |
| 15 | Run the authorization suite | 0 successful cross-company accesses | SC-005 |
| 16 | Stop object storage and call `GET /api/health` | `503` with `objectStorage: down` | Constitution (health checks) |

## Performance check

```bash
pnpm --filter api seed:perf              # one owner + 100 companies
pnpm build && pnpm start                 # production build
pnpm perf                                # Playwright city-load (20 runs) + API timing (200 requests per operation)
```

Pass when the city is ready within 2 seconds at p95 and company reads, updates, and transitions
complete within 1 second at p95 (SC-002, SC-003), under the conditions in
[research R15](research.md).
