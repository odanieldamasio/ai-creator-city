---

description: "Task list for feature 001-city-core"
---

# Tasks: City Core & Company Management

**Input**: Design documents from `/specs/001-city-core/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included. Constitution Principle VIII requires automated tests for critical business
rules, permissions, tenant isolation, approval gates, failure handling, and critical workflows.
This overrides the template's "tests are optional" default. Within each story, write the tests
first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested
independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: User story from spec.md (US1–US5)
- Field constraints are cited as `data-model.md` + `Entity.field` and are not repeated here

## Path Conventions

Web application workspace per [plan.md](plan.md): `apps/api/` (NestJS), `apps/web/` (Next.js),
`packages/contracts/` (shared Zod schemas). The browser reaches the API at `/api`.

## Resolved Decisions (2026-12-06)

All decisions are recorded in spec.md (Clarifications, FR-039 to FR-043). No task is blocked.

| ID | Decision | Spec | Tasks |
|----|----------|------|-------|
| D1 | Interface in pt-BR, with pt-BR date/number formats; text kept in one module | FR-042 | T036, T037 |
| D2 | Operator command `owner:reset-password` resets the password and ends all sessions | FR-005 | T048 |
| D3 | Sign-in success, failure, block, sign-out, and password reset recorded as security events | FR-041 | T013, T029, T046 |
| D4 | No maximum number of companies; 100 is the tested volume | Edge Cases, SC-002 | T059, T108 |
| D5 | Sessions: 12 h idle, 30 days maximum. Sign-in blocked 15 min after 5 failures in 15 min | FR-040 | T024, T046 |
| D6 | Passwords ≥ 12 characters and not on the bundled common-password list | FR-039 | T022, T044, T048 |

Still open (checklist review, not blocking): responsive viewport widths (checklists/ux.md CHK011)
and the destination after creating a company (checklists/ux.md CHK005). Tasks use the defaults
named in them.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Workspace, tooling, and local services

- [X] T001 Create the pnpm/Turborepo workspace root: `package.json` (with `packageManager` field for Corepack), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `turbo.json`, `.gitignore` (including `.env`), and `.nvmrc` pinned to the current Node.js active LTS, per research R1
- [X] T002 [P] Add strict TypeScript base config `tsconfig.base.json`, ESLint flat config `eslint.config.mjs`, and Prettier config `.prettierrc` at the repository root
- [X] T003 [P] Create `docker-compose.yml` with PostgreSQL and MinIO (with health checks and a bucket bootstrap) and `.env.example` listing `DATABASE_URL`, object storage endpoint/bucket/keys, and `APP_ORIGIN`, with placeholder values only, per research R14
- [X] T004 Scaffold the NestJS app in `apps/api/` (`package.json`, `tsconfig.json`, `src/main.ts`, `src/app.module.ts`) with Vitest + SWC configured in `apps/api/vitest.config.ts` and a separate integration config `apps/api/vitest.integration.config.ts`
- [X] T005 [P] Scaffold the Next.js App Router app in `apps/web/` (`package.json`, `tsconfig.json`, `src/app/layout.tsx`) with a `/api/:path*` rewrite to the API in `apps/web/next.config.ts` and Vitest configured in `apps/web/vitest.config.ts`, per research R3
- [X] T006 [P] Scaffold `packages/contracts/` (`package.json`, `tsconfig.json`, `src/index.ts`) exporting Zod schemas and inferred types, consumed by `apps/api` and `apps/web`, per research R7
- [X] T007 [P] Configure Playwright with axe accessibility checks in `apps/web/playwright.config.ts` and `apps/web/tests/e2e/support/a11y.ts`
- [X] T008 [P] Create the integration-test database helper in `apps/api/tests/support/database.ts` that starts PostgreSQL with Testcontainers, applies Prisma migrations, and truncates tables between tests, per research R12
- [X] T009 Define root scripts in `package.json` and pipelines in `turbo.json` for `dev`, `lint`, `format:check`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`, and `perf`, matching [quickstart.md](quickstart.md) (depends on T004, T005, T006)
- [X] T010 [P] Create `.github/workflows/ci.yml` running frozen-lockfile install, lint, format check, typecheck, unit tests, integration tests, Prisma migration drift check, build, and e2e tests, per research R14 (depends on T009)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Persistence, security, auditing, and shared web infrastructure required by every story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Persistence

- [X] T011 Define `Account`, `Session`, and `City` in `apps/api/prisma/schema.prisma` per data-model.md `Account.email`, `Account.passwordHash`, `Account.displayName`, `Session.accountId`, `Session.tokenHash`, `Session.lastSeenAt`, `Session.expiresAt`, `City.ownerAccountId`, and `City.layoutVersion`, and generate the first migration in `apps/api/prisma/migrations/`
- [X] T012 Define `Company`, `CompanyPermission`, `Building`, and `AuditEntry` in `apps/api/prisma/schema.prisma` per data-model.md, including data-model.md `Company.nameKey` (unique per `Company.cityId`), `CompanyPermission.accountId` + `CompanyPermission.companyId` (composite primary key), `CompanyPermission.role`, `Building.companyId` (primary key: exactly one building per company), `Building.plotIndex` (unique per `Building.cityId`), `AuditEntry.companyId`, `AuditEntry.action`, and the listed indexes and generate the migration (depends on T011)
- [X] T013 Define `SecurityEvent` in `apps/api/prisma/schema.prisma` per data-model.md `SecurityEvent.type`, `SecurityEvent.accountId`, `SecurityEvent.emailKey`, `SecurityEvent.ipAddress`, and `SecurityEvent.correlationId`, with the `(emailKey, type, createdAt)` index, and generate the migration (depends on T012)
- [X] T014 Add a migration `apps/api/prisma/migrations/<timestamp>_append_only_tables/migration.sql` installing triggers that reject `UPDATE` and `DELETE` on the audit entries and security events tables, per data-model.md `AuditEntry` and `SecurityEvent` and research R9 and R16 (depends on T013)
- [X] T015 Implement `PrismaService` and a transaction helper in `apps/api/src/common/prisma/prisma.service.ts` and `apps/api/src/common/prisma/prisma.module.ts` (depends on T013, which generates the Prisma client)

### Cross-cutting API infrastructure

- [X] T016 [P] Implement Zod-validated environment configuration in `apps/api/src/common/config/config.ts` that fails fast on missing values and never logs secret values
- [X] T017 [P] Configure structured logging with `nestjs-pino`, a correlation-id middleware (`X-Request-Id` in, generated if absent, echoed in responses), and redaction of cookies, `Authorization`, passwords, and session tokens in `apps/api/src/common/logging/logging.module.ts` and `apps/api/src/common/logging/correlation-id.middleware.ts`, per research R13
- [X] T018 [P] Implement the `application/problem+json` exception filter with field-level `errors` and `requestId` in `apps/api/src/common/http/problem-details.filter.ts` and a Zod validation pipe in `apps/api/src/common/http/zod-validation.pipe.ts`, per [contracts/openapi.yaml](contracts/openapi.yaml) `Problem`
- [X] T019 [P] Implement a global guard rejecting state-changing requests whose `Origin` does not match `APP_ORIGIN` with `403` in `apps/api/src/common/http/origin.guard.ts`, per research R5
- [X] T020 [P] Add shared schemas (problem details, cursor pagination `{ items, nextCursor }`, uuid params) in `packages/contracts/src/common.ts`

### Authentication and authorization core

- [ ] T021 [P] Write unit tests for Argon2id hashing and verification (wrong passwords rejected) and for the password policy (11 characters rejected, 12 accepted, listed common passwords rejected regardless of letter case) in `apps/api/tests/unit/auth/password.test.ts`
- [ ] T022 Implement password hashing, verification, and the policy check in `apps/api/src/modules/auth/domain/password.ts` per data-model.md `Account.passwordHash` and spec FR-039, with the bundled common-password list in `apps/api/src/modules/auth/domain/common-passwords.txt` whose source and license are recorded in `apps/api/src/modules/auth/domain/COMMON-PASSWORDS-SOURCE.md` (depends on T021)
- [ ] T023 [P] Write unit tests for session rules (valid; ended after 12 h idle; ended 30 days after sign-in even when active; revoked; raw token never stored) in `apps/api/tests/unit/auth/session.test.ts`
- [ ] T024 Implement `SessionService` (create with a random opaque token, store only its hash, validate, touch `lastSeenAt`, delete) in `apps/api/src/modules/auth/session.service.ts` per data-model.md `Session.tokenHash`, `Session.lastSeenAt`, and `Session.expiresAt`; durations per spec FR-040 defined as named constants in `apps/api/src/modules/auth/domain/session-policy.ts`, plus `deleteAllForAccount` for password resets (depends on T023, T015)
- [ ] T025 Implement the global `SessionGuard` reading the `acc_session` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`), a `@Public()` decorator, and a `@CurrentAccount()` parameter decorator in `apps/api/src/modules/auth/session.guard.ts` and `apps/api/src/modules/auth/decorators.ts` (depends on T024)
- [ ] T026 [P] Write unit tests for `CompanyAccessPolicy`: access granted only with a permission row, `OWNER` allows every action of this feature, and missing versus forbidden both produce the same not-found error, in `apps/api/tests/unit/companies/company-access.policy.test.ts`
- [ ] T027 Implement `CompanyAccessPolicy` in `apps/api/src/modules/companies/domain/company-access.policy.ts` per data-model.md `CompanyPermission.role` and research R6, and a `CompanyNotFoundError` mapped to the shared `404` problem response (depends on T026)
- [ ] T028 Implement the transactional `AuditWriter` (takes the transaction client, actor, company, action, and before/after values; stores only changed fields; never stores credentials or file contents) in `apps/api/src/modules/audit/audit.writer.ts` per data-model.md `AuditEntry.action`, `AuditEntry.changes`, `AuditEntry.actorAccountId`, and `AuditEntry.correlationId` (depends on T015)
- [ ] T029 Implement `SecurityEventWriter` (record an event; count `SIGN_IN_FAILED` events for an email key in the last 15 minutes; never accepts passwords or tokens) in `apps/api/src/modules/auth/security-event.writer.ts` per data-model.md `SecurityEvent.type`, `SecurityEvent.emailKey`, and `SecurityEvent.ipAddress`, with unit tests in `apps/api/tests/unit/auth/security-event.writer.test.ts` (depends on T015)
- [ ] T030 [P] Implement the `ObjectStorage` port and the S3-compatible adapter (put, get stream, delete; private bucket) in `apps/api/src/modules/storage/object-storage.port.ts` and `apps/api/src/modules/storage/s3-object-storage.adapter.ts`, per research R11
- [ ] T031 [P] Implement `GET /api/health` reporting database and object-storage readiness (`200`/`503`) in `apps/api/src/modules/health/health.controller.ts`, per [contracts/openapi.yaml](contracts/openapi.yaml) `/health`
- [ ] T032 Create the integration test app factory in `apps/api/tests/support/app.ts` and fixtures in `apps/api/tests/support/fixtures.ts` that create the owner with a city and a second, test-only "foreign" account with its own city and companies (required by SC-005; see checklists/security.md CHK015) (depends on T008, T025)
- [ ] T033 Create the tenant-isolation harness in `apps/api/tests/authz/company-isolation.test.ts`: a table of company-scoped endpoints (empty at first) and a runner that calls each one as the foreign account and anonymously and asserts no success and an identical `404`/`401` response. Each story adds its endpoints to this table (SC-005) (depends on T032)
- [ ] T034 Write integration tests for the foundation in `apps/api/tests/integration/foundation.test.ts`: health endpoint, audit trigger rejects update/delete, origin guard returns `403`, problem+json shape, correlation id echoed, redaction of secrets in log output, and update/delete rejected on security events (depends on T032, T014, T017, T018, T019, T031)

### Web foundation

- [ ] T035 [P] Implement the typed API client (same-origin fetch, problem+json parsing into typed errors, `401` handling that redirects to sign-in; when the `401` interrupts a change, keep a notice that is shown after the next sign-in saying the change was not saved, per spec Edge Cases) in `apps/web/src/lib/api/client.ts` and the TanStack Query provider in `apps/web/src/app/providers.tsx`
- [ ] T036 [P] Create the central interface-text module `apps/web/src/i18n/messages.ts` in pt-BR; every user-visible string in later tasks MUST come from it (spec FR-042)
- [ ] T037 [P] Implement pt-BR date and number formatting helpers with `Intl` in `apps/web/src/i18n/format.ts` (with unit tests in `apps/web/src/i18n/format.test.ts`) and set `lang="pt-BR"` in `apps/web/src/app/layout.tsx` (spec FR-042)
- [ ] T038 [P] Implement shared screen-state components (`Loading`, `Empty`, `ErrorState` with retry, `Unavailable`, `NotAvailableYet`) in `apps/web/src/components/states/` per spec FR-036 and FR-029

**Checkpoint**: Foundation ready. User story work can begin.

---

## Phase 3: User Story 1 - Sign in and view my city (Priority: P1) 🎯 MVP

**Goal**: The owner signs in and sees their city (empty state when there are no companies); unauthenticated and foreign access is denied.

**Independent Test**: Create the owner with `owner:create`, sign in, see the empty city; sign out; confirm `GET /api/city` returns `401` and that a foreign account sees none of the owner's data.

### Tests for User Story 1

- [ ] T039 [P] [US1] Write integration tests in `apps/api/tests/integration/auth.test.ts`: login success sets the cookie; wrong email and wrong password return the same `401`; the 6th attempt after 5 failures within 15 minutes returns `429` with `Retry-After`, also for an email with no account, and sign-in works again after 15 minutes; a `SIGN_IN_SUCCEEDED`, `SIGN_IN_FAILED`, `SIGN_IN_BLOCKED`, or `SIGNED_OUT` security event is recorded for each case without the password; logout deletes the session; sessions idle for 12 h or older than 30 days return `401`; `POST /api/auth/register` and any other account-creation path return `404` (FR-005, FR-040, FR-041)
- [ ] T040 [P] [US1] Write integration tests for `owner:create` in `apps/api/tests/integration/owner-create.test.ts`: creates the account and city in one transaction, rejects invalid email, rejects a password that breaks the policy (FR-039), refuses a second owner
- [ ] T041 [P] [US1] Write integration tests in `apps/api/tests/integration/city.test.ts`: `401` without a session; empty `buildings` for a new owner; only `ACTIVE`/`PAUSED` companies the account can access are returned; foreign companies never appear; `overview` counts per status match the stored records and exclude foreign companies; `production.status` is `unavailable` (FR-031, FR-032)
- [ ] T042 [P] [US1] Write unit tests for the plot-to-grid layout function (layout v1, fixed column count, deterministic) in `apps/api/tests/unit/city/layout.test.ts`
- [ ] T043 [P] [US1] Write the e2e journey in `apps/web/tests/e2e/us1-sign-in.spec.ts`: signed-out redirect to sign-in, sign-in, empty city with guidance, sign-out, with axe checks on both screens

### Implementation for User Story 1

- [ ] T044 [US1] Implement the `owner:create` operator command (interactive email, display name, password; creates `Account` and `City` in one transaction; refuses when an owner exists) in `apps/api/src/modules/auth/owner-create.command.ts` with the `owner:create` script in `apps/api/package.json`, per data-model.md `Account.email`, `Account.displayName`, `City.ownerAccountId`, and `City.layoutVersion`, using the password policy from T022
- [ ] T045 [P] [US1] Add login request and `SessionInfo` schemas in `packages/contracts/src/auth.ts` per [contracts/openapi.yaml](contracts/openapi.yaml) `/auth/*`
- [ ] T046 [US1] Implement `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/session` in `apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/modules/auth/auth.service.ts`, and `apps/api/src/modules/auth/auth.module.ts`: sign-in block per spec FR-040 using the failure count from `SecurityEventWriter` (`429` + `Retry-After`), and a security event for every outcome per spec FR-041 (depends on T045, T029)
- [ ] T047 [P] [US1] Write integration tests for `owner:reset-password` in `apps/api/tests/integration/owner-reset-password.test.ts`: the password changes, the policy is enforced, every session of the owner is deleted, and a `PASSWORD_RESET` security event is recorded
- [ ] T048 [US1] Implement the `owner:reset-password` operator command in `apps/api/src/modules/auth/owner-reset-password.command.ts` with the script in `apps/api/package.json`, per spec FR-005 and FR-039 and data-model.md `SecurityEvent.type` (depends on T047, T024, T029)
- [ ] T049 [P] [US1] Implement the pure layout function mapping `plotIndex` to `{ column, row }` for layout v1 in `apps/api/src/modules/city/domain/layout.ts` per data-model.md `Building.plotIndex` and `City.layoutVersion`
- [ ] T050 [P] [US1] Add the `City` response schema in `packages/contracts/src/city.ts` with `layout`, `buildings`, and `overview` per [contracts/openapi.yaml](contracts/openapi.yaml) `City`
- [ ] T051 [US1] Implement `GET /api/city` returning `layout`, `buildings` for `ACTIVE`/`PAUSED` companies, and `overview` (per-status counts and `production: { status: "unavailable" }`, spec FR-031 and FR-032), all scoped through `CompanyAccessPolicy`, in `apps/api/src/modules/city/city.service.ts` and `apps/api/src/modules/city/city.controller.ts` (depends on T049, T050)
- [ ] T052 [US1] Implement the sign-in page (including the blocked-sign-in message with the time to try again) in `apps/web/src/app/(auth)/sign-in/page.tsx`, and the redirect of signed-out visitors in `apps/web/src/proxy.ts` or `apps/web/src/middleware.ts`, whichever is the request-interception convention in the current official Next.js documentation
- [ ] T053 [P] [US1] Implement the city view-model mapper with unit tests in `apps/web/src/features/city/view-model.ts` and `apps/web/src/features/city/view-model.test.ts` per [contracts/city-view-model.md](contracts/city-view-model.md)
- [ ] T054 [US1] Implement `CityRenderer` (one focusable button per building, accessible label, visible focus ring, arrow-key navigation with a single Tab stop, paused appearance not based on color alone, labeled-button fallback when sprites fail) in `apps/web/src/features/city/CityRenderer.tsx`, with initial placeholder sprites in `apps/web/public/sprites/`, per [contracts/city-view-model.md](contracts/city-view-model.md) (depends on T053)
- [ ] T055 [US1] Add `GET /api/city` (foreign companies never present) to the isolation table in `apps/api/tests/authz/company-isolation.test.ts`
- [ ] T056 [US1] Implement the city page with loading, empty (with create-company guidance), and error states and a sign-out action in `apps/web/src/app/(app)/city/page.tsx` and `apps/web/src/app/(app)/layout.tsx` (depends on T054, T051)

**Checkpoint**: The owner can sign in, see an empty city, and sign out. Access without a session is denied.

---

## Phase 4: User Story 2 - Create a company that appears in the city (Priority: P1)

**Goal**: The owner creates a company that gets a building on the next free plot and appears in the city; it persists across restarts.

**Independent Test**: Create a company with only a name, see it as a selectable building on plot 0, restart the API, and confirm it is unchanged with one `COMPANY_CREATED` audit entry.

### Tests for User Story 2

- [ ] T057 [P] [US2] Write unit tests for company field validation and name normalization (trimming, letter case, length bounds, format list deduplication, frequency count/period pairing) in `packages/contracts/src/company.test.ts` and `apps/api/tests/unit/companies/company-name.test.ts`
- [ ] T058 [P] [US2] Write unit tests for plot assignment (lowest free index; plots of archived companies stay reserved) in `apps/api/tests/unit/city/plot-assignment.test.ts`
- [ ] T059 [P] [US2] Write integration tests in `apps/api/tests/integration/companies-create.test.ts`: `201` with building, `OWNER` permission, and audit entry; `400` with field errors; `409` on duplicate name including archived companies; `initialStatus: PAUSED`; no partial records when a failure is injected after the company insert; concurrent creations get distinct plots; creating a 101st company succeeds (no maximum, D4); data unchanged after recreating the app against the same database (SC-004)
- [ ] T060 [P] [US2] Write integration tests for `GET /api/companies` (default `ACTIVE,PAUSED`, `status=ARCHIVED`, ordering by name, cursor pagination, foreign companies never listed) in `apps/api/tests/integration/companies-list.test.ts`
- [ ] T061 [P] [US2] Write the e2e journey in `apps/web/tests/e2e/us2-create-company.spec.ts`: create with only a name, validation errors shown in pt-BR, the building appears in the city without a page reload (SC-001), the company appears in the non-visual list, keyboard-only completion

### Implementation for User Story 2

- [ ] T062 [P] [US2] Define the predefined brand themes and building variants in `packages/contracts/src/catalog.ts` per data-model.md `Company.brandThemeId` and `Building.variantId`, with matching sprite files in `apps/web/public/sprites/`
- [ ] T063 [US2] Add `CompanyFields`, `CompanyCreate`, `CompanyUpdate`, `Company`, and `CompanySummary` schemas in `packages/contracts/src/company.ts` per data-model.md `Company.name`, `Company.description`, `Company.brandDisplayName`, `Company.brandThemeId`, `Company.contentNiche`, `Company.targetAudience`, `Company.locale`, `Company.primaryPlatform`, `Company.contentFormats`, `Company.targetFrequencyCount`, `Company.targetFrequencyPeriod`, `Company.publicationNotes`, `Company.status`, `Company.version`, and `Building.variantId`, and [contracts/openapi.yaml](contracts/openapi.yaml) (depends on T062, T057)
- [ ] T064 [P] [US2] Implement name normalization producing the uniqueness key in `apps/api/src/modules/companies/domain/company-name.ts` per data-model.md `Company.nameKey`
- [ ] T065 [P] [US2] Implement plot assignment in `apps/api/src/modules/city/domain/plot-assignment.ts` per data-model.md `Building.plotIndex` and research R10
- [ ] T066 [US2] Implement the account-scoped `CompanyRepository` (every query joins `CompanyPermission` for the acting account; no unscoped lookup exists) in `apps/api/src/modules/companies/company.repository.ts`, per research R6
- [ ] T067 [US2] Implement `CompaniesService.create` in `apps/api/src/modules/companies/companies.service.ts`: one transaction creating the company, its `OWNER` permission, its building, and the `COMPANY_CREATED` audit entry; status from `initialStatus` (default `ACTIVE`) per data-model.md `Company.status`; `Company.version` starts at 1; retry on plot collision; map the unique-name violation to `409` (depends on T063, T064, T065, T066)
- [ ] T068 [US2] Implement `POST /api/companies` and `GET /api/companies` (status filter, cursor pagination) in `apps/api/src/modules/companies/companies.controller.ts` and `apps/api/src/modules/companies/companies.module.ts` (depends on T067)
- [ ] T069 [US2] Add `POST /api/companies` and `GET /api/companies` (foreign companies never listed) to the isolation table in `apps/api/tests/authz/company-isolation.test.ts`
- [ ] T070 [US2] Implement `CompanyForm` (all fields, client validation with the shared schemas, server field errors mapped to inputs, input kept on failure) in `apps/web/src/features/companies/CompanyForm.tsx`
- [ ] T071 [US2] Implement the create-company page in `apps/web/src/app/(app)/companies/new/page.tsx`; after success, invalidate the city query and return to the city with focus on the new building (destination to be confirmed under checklists/ux.md CHK005) (depends on T070)
- [ ] T072 [US2] Implement the non-visual company list (all city operations reachable from it) in `apps/web/src/app/(app)/companies/page.tsx` per spec FR-012

**Checkpoint**: MVP complete. The owner can sign in, create companies, and see them in the city and in the list.

---

## Phase 5: User Story 3 - Open a company's management page (Priority: P2)

**Goal**: Selecting a building opens the company page with identity, status, configuration, and section navigation.

**Independent Test**: Select a building by pointer and by keyboard; the right page opens; future sections show "not available yet"; switching companies never shows the previous company's data.

### Tests for User Story 3

- [ ] T073 [P] [US3] Write integration tests for `GET /api/companies/{companyId}` in `apps/api/tests/integration/companies-get.test.ts`: `200` for own active, paused, and archived companies; identical `404` bodies for a missing id and a foreign company
- [ ] T074 [P] [US3] Write the e2e journey in `apps/web/tests/e2e/us3-company-page.spec.ts`: open by pointer and by keyboard, navigate all sections, "not available yet" states, switch from company A to B without stale data, axe checks

### Implementation for User Story 3

- [ ] T075 [US3] Implement `GET /api/companies/{companyId}` in `apps/api/src/modules/companies/companies.controller.ts` and `apps/api/src/modules/companies/companies.service.ts`
- [ ] T076 [P] [US3] Implement company query hooks keyed by company id in `apps/web/src/lib/api/companies.ts`
- [ ] T077 [US3] Implement the company layout with identity header (logo or fallback, name, status) and section navigation in `apps/web/src/app/(app)/companies/[companyId]/layout.tsx` (depends on T076)
- [ ] T078 [US3] Implement the company overview page showing identity and configuration in `apps/web/src/app/(app)/companies/[companyId]/page.tsx`
- [ ] T079 [P] [US3] Implement the departments, agents, production, publishing, and analytics section pages using `NotAvailableYet` in `apps/web/src/app/(app)/companies/[companyId]/(future)/[section]/page.tsx` per spec FR-029
- [ ] T080 [US3] Add `GET /api/companies/{companyId}` to the isolation table in `apps/api/tests/authz/company-isolation.test.ts`
- [ ] T081 [US3] Wire building selection in the city page to navigate to `/companies/{companyId}` in `apps/web/src/app/(app)/city/page.tsx`

**Checkpoint**: Buildings open their company pages.

---

## Phase 6: User Story 4 - Edit and manage the company lifecycle (Priority: P2)

**Goal**: The owner edits companies and pauses, reactivates, archives, and restores them, with full audit history.

**Independent Test**: Edit, pause, reactivate, archive (with confirmation), restore; confirm the archived view, the return to `PAUSED` on the same plot, and one audit entry per change.

### Tests for User Story 4

- [ ] T082 [P] [US4] Write unit tests for the lifecycle state machine (all allowed transitions, every disallowed one rejected, restore goes to `PAUSED`, archived is read-only) in `apps/api/tests/unit/companies/lifecycle.test.ts`
- [ ] T083 [P] [US4] Write integration tests for `PATCH /api/companies/{companyId}` in `apps/api/tests/integration/companies-update.test.ts`: partial update with audit diff; stale `version` returns `409`; archived company returns `409` (FR-043); duplicate name returns `409`; field errors return `400`
- [ ] T084 [P] [US4] Write integration tests for pause, reactivate, archive, and restore in `apps/api/tests/integration/companies-lifecycle.test.ts`: allowed transitions with audit entries; disallowed transitions return `409` with status unchanged; archive without `confirm: true` returns `400`; restore returns `PAUSED` with the original plot; stale `version` returns `409`
- [ ] T085 [P] [US4] Write integration tests for the logo endpoints in `apps/api/tests/integration/companies-logo.test.ts`: valid PNG/JPEG/WebP accepted and audited; file over 2 MB returns `413`; SVG or a renamed non-image returns `415`; archived company returns `409`; stale `version` returns `409`; storage failure leaves the company unchanged
- [ ] T086 [P] [US4] Write integration tests for `GET /api/companies/{companyId}/audit-entries` (newest first, pagination, foreign company returns `404`) in `apps/api/tests/integration/audit-history.test.ts`
- [ ] T087 [P] [US4] Write the e2e journeys in `apps/web/tests/e2e/us4-lifecycle.spec.ts`: edit, pause, reactivate, archive with confirmation, archived view, restore; two tabs editing the same company where the second save shows the reload message; and after each change, the status and buildings shown match `GET /api/city` and `GET /api/companies/{companyId}` (SC-008)

### Implementation for User Story 4

- [ ] T088 [US4] Implement the lifecycle state machine in `apps/api/src/modules/companies/domain/lifecycle.ts` per data-model.md `Company.status`, `Company.archivedAt`, and the lifecycle table (depends on T082)
- [ ] T089 [US4] Implement `CompaniesService.update` with optimistic concurrency on data-model.md `Company.version`, archived read-only rejection (spec FR-043), name-key recalculation, and a `COMPANY_UPDATED` audit entry in the same transaction, plus `PATCH /api/companies/{companyId}`, in `apps/api/src/modules/companies/companies.service.ts` and `apps/api/src/modules/companies/companies.controller.ts`
- [ ] T090 [US4] Implement `POST /api/companies/{companyId}/pause|reactivate|archive|restore` using the state machine, version check, and audit entries in one transaction, in `apps/api/src/modules/companies/companies.service.ts` and `apps/api/src/modules/companies/companies.controller.ts` (depends on T088)
- [ ] T091 [US4] Implement `LogoService` and `GET|PUT|DELETE /api/companies/{companyId}/logo` (content-signature check, 2 MB limit, SVG rejected, storage write before the database update with cleanup on failure, `COMPANY_LOGO_CHANGED`/`COMPANY_LOGO_REMOVED` audit entries) in `apps/api/src/modules/companies/logo.service.ts` and `apps/api/src/modules/companies/logo.controller.ts` per data-model.md `Company.logoObjectKey` and research R11
- [ ] T092 [P] [US4] Implement `GET /api/companies/{companyId}/audit-entries` in `apps/api/src/modules/audit/audit.controller.ts` and `apps/api/src/modules/audit/audit.query.ts`
- [ ] T093 [US4] Add `PATCH /api/companies/{companyId}`, the four transition endpoints, the three logo endpoints, and `GET /api/companies/{companyId}/audit-entries` to the isolation table in `apps/api/tests/authz/company-isolation.test.ts`
- [ ] T094 [US4] Implement mutation hooks with optimistic updates that roll back on failure and a `409` handler that asks the owner to reload, in `apps/web/src/lib/api/companies.ts` per spec FR-035 and FR-019
- [ ] T095 [US4] Implement the company settings page (edit with `CompanyForm`, logo upload/removal) in `apps/web/src/app/(app)/companies/[companyId]/settings/page.tsx` (depends on T094)
- [ ] T096 [US4] Implement lifecycle actions and the archive confirmation dialog (keyboard accessible, explains consequences and how to restore) in `apps/web/src/features/companies/LifecycleActions.tsx` (depends on T094)
- [ ] T097 [P] [US4] Implement the archived companies view (read-only details and restore) in `apps/web/src/app/(app)/archived/page.tsx` per spec FR-027
- [ ] T098 [P] [US4] Implement the audit history page in `apps/web/src/app/(app)/companies/[companyId]/history/page.tsx` per spec FR-034

**Checkpoint**: Full company lifecycle with audit history.

---

## Phase 7: User Story 5 - Monitor the city overview (Priority: P3)

**Goal**: The city shows active, paused, and archived counts and marks production metrics as unavailable.

**Independent Test**: With 2 active, 1 paused, and 1 archived company, the overview shows 2 / 1 / 1 and "unavailable" for production.

The overview data is returned by `GET /api/city` since US1 (T051); this story adds its presentation.

### Tests for User Story 5

- [ ] T099 [P] [US5] Write unit tests for the overview panel (counts in pt-BR number format, "indisponível" for production metrics, zero shown only when the count is zero) in `apps/web/src/features/city/CityOverview.test.tsx`
- [ ] T100 [P] [US5] Write the e2e check in `apps/web/tests/e2e/us5-overview.spec.ts`: with 2 active, 1 paused, and 1 archived company the panel shows 2 / 1 / 1, matching `GET /api/city` (SC-008)

### Implementation for User Story 5

- [ ] T101 [US5] Implement the overview view model (counts and the production "unavailable" state, formatted with T037) in `apps/web/src/features/city/overview-view-model.ts` per spec FR-031 and FR-032
- [ ] T102 [US5] Implement the overview panel in `apps/web/src/features/city/CityOverview.tsx` and add it to `apps/web/src/app/(app)/city/page.tsx` (depends on T101)

**Checkpoint**: All user stories complete.

---

## Phase 8: Polish & Security Gates

**Purpose**: Cross-story verification, blocked decisions, performance, and documentation

- [ ] T103 Add a completeness check to `apps/api/tests/authz/company-isolation.test.ts` that fails when any company-scoped path in `specs/001-city-core/contracts/openapi.yaml` is missing from the isolation table (SC-005)
- [ ] T104 [P] Write an integration test in `apps/api/tests/integration/audit-coverage.test.ts` asserting that every successful creation, edit, transition, and logo change has exactly one matching audit entry (SC-006)
- [ ] T105 [P] Produce or source the final pixel-art sprites (each building variant, paused appearance, city ground and plots) in `apps/web/public/sprites/`, recording the origin and license of every file in `apps/web/public/sprites/LICENSES.md` (Constitution: licensed or owned media)
- [ ] T106 [P] Write a full-app accessibility and keyboard-only e2e pass over all screens in `apps/web/tests/e2e/a11y.spec.ts` (SC-007)
- [ ] T107 [P] Add responsive e2e checks at desktop, tablet, and mobile viewports (default widths 1280, 768, and 360 px until checklists/ux.md CHK011 is reviewed) in `apps/web/tests/e2e/responsive.spec.ts` per spec FR-037
- [ ] T108 [P] Implement the `seed:perf` script (one owner, 100 companies, the tested volume per D4) in `apps/api/prisma/seed-perf.ts` and register it in `apps/api/package.json`
- [ ] T109 Implement the performance checks per research R15 in `apps/web/tests/perf/city-load.perf.ts` (20 city loads, p95 ≤ 2 s) and `apps/api/tests/perf/api-timing.perf.ts` (200 sequential requests per operation, p95 ≤ 1 s), wired to `pnpm perf` (SC-002, SC-003) (depends on T108)
- [ ] T110 [P] Update `CLAUDE.md` (real commands, single-test command, current state), `README.md`, and `specs/001-city-core/quickstart.md` to match the implemented scripts
- [ ] T111 Run every validation scenario in `specs/001-city-core/quickstart.md` and record the results in `specs/001-city-core/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; blocks all user stories
- **US1 (Phase 3)** and **US2 (Phase 4)**: depend on Foundational. US2's UI shows companies in the city built by US1, but its API and tests are independent
- **US3 (Phase 5)**: depends on Foundational; uses companies created through US2 (tests create them through fixtures)
- **US4 (Phase 6)**: depends on Foundational; reuses `CompanyForm` from US2 and the company layout from US3
- **US5 (Phase 7)**: depends on Foundational; extends the city endpoint from US1
- **Polish (Phase 8)**: depends on all stories
- **Tenant isolation**: each story's checkpoint requires its endpoints in the isolation table (T033) and passing

### Within Each User Story

- Tests first, and they must fail before implementation
- Contracts and domain functions before services; services before controllers; API before UI
- Commit after each task or logical group

### Parallel Opportunities

- Setup: T002, T003, T005, T006, T007, T008
- Foundational: T015, T016, T017, T018, T019, T020, T030, T031, and the web foundation tasks; each unit-test task runs in parallel with the others
- Each story: all test tasks marked [P] in parallel; contract, domain, and UI tasks marked [P] in parallel

---

## Parallel Example: User Story 2

```bash
# Tests together:
Task: "Unit tests for company field validation and name normalization"
Task: "Unit tests for plot assignment"
Task: "Integration tests for POST /api/companies"
Task: "Integration tests for GET /api/companies"
Task: "E2E create-company journey"

# Then domain pieces together:
Task: "Predefined themes and building variants in packages/contracts/src/catalog.ts"
Task: "Name normalization in apps/api/src/modules/companies/domain/company-name.ts"
Task: "Plot assignment in apps/api/src/modules/city/domain/plot-assignment.ts"
```

---

## Implementation Strategy

### MVP First (User Stories 1 and 2)

US1 alone only shows an empty city, so the MVP is US1 + US2 (both P1):

1. Phase 1: Setup
2. Phase 2: Foundational
3. Phase 3: US1, then validate it independently
4. Phase 4: US2, then validate it independently and demo

### Incremental Delivery

1. Setup + Foundational
2. US1 + US2 (MVP)
3. US3, then US4, then US5, validating each independently
4. Phase 8

### Batches for `/speckit-implement`

Implement one phase (or a smaller task group) per run, review the diff, run tests, then continue.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- Do not implement anything listed in spec FR-038 (out of scope)
- Never commit `.env` or real credentials
