# Research: City Core & Company Management

**Feature**: `001-city-core` | **Date**: 2026-12-06 | **Plan**: [plan.md](plan.md)

Each decision follows the format Decision / Rationale / Alternatives considered. The stack direction
is locked by the Constitution; the research below decides how to apply it to this feature and which
parts of it this feature does not need yet.

Exact package versions are not fixed here. They MUST be the current stable releases at the time of
implementation, checked against official documentation, and pinned in the lockfile.

## R1. Repository structure and workspace tooling

- **Decision**: pnpm workspaces with Turborepo. Two apps (`apps/web`, `apps/api`) and one shared
  package (`packages/contracts`). Node.js on the current active LTS line.
- **Rationale**: the web app and the API share request/response schemas. A single workspace keeps
  those contracts typed end to end, and Turborepo caches lint, typecheck, test, and build per
  package. pnpm is already the package manager named in `docs/DEVELOPMENT-WORKFLOW.md`.
- **Alternatives considered**: npm/yarn workspaces without a task runner (no caching or task
  graph); Nx (more capable but heavier than needed for two apps); separate repositories (breaks
  shared contracts and complicates atomic changes).
- **Note**: Node.js 26 no longer bundles Corepack, so pnpm is installed on its own (standalone
  installer or `npm i -g pnpm`). The root `package.json` pins the version in `packageManager`.
- **Versions chosen at setup (2026-12-06)**: TypeScript 6.0 instead of 7.0, because
  `typescript-eslint` supports TypeScript below 6.1 only. Prisma 7.10 (latest stable), because the
  `latest` npm tag points to an 8.0 release candidate.

## R2. Infrastructure this feature needs (and what it defers)

- **Decision**: this feature uses PostgreSQL and S3-compatible object storage (for logos). It does
  NOT introduce Redis, BullMQ, WebSockets, or FFmpeg/Remotion.
- **Rationale**: every operation in this feature is a short request/response with no long-running
  work (Constitution VI applies to long-running operations) and nothing is broadcast in real time.
  Adding unused infrastructure contradicts Principle IV ("avoid premature abstraction and
  unnecessary dependencies"). The locked stack remains the direction; these components arrive with
  the first feature that needs them (agent execution and production).
- **Alternatives considered**: add Redis/BullMQ/WebSockets now "for later" (rejected: untested,
  unused infrastructure and a larger attack surface); store logos in PostgreSQL (rejected: mixes
  binary media into the relational store, and the stack already names S3-compatible storage).

## R3. Web application structure and data fetching

- **Decision**: Next.js App Router. Authenticated pages render client components that read server
  state through TanStack Query. The browser calls the API on the same origin through a Next.js
  rewrite of `/api/*` to the NestJS service.
- **Rationale**: same-origin calls keep the session cookie first-party and avoid CORS. TanStack
  Query provides caching keyed by company id (prevents stale company context, FR-030) and
  rollback of optimistic updates on failure (FR-035).
- **Alternatives considered**: calling NestJS from Next.js server components only (adds a second
  session hop and duplicates auth handling); direct cross-origin calls to the API (CORS and
  third-party cookie complexity).

## R4. Pixel-art city rendering

- **Decision**: render the city as accessible DOM elements. The city is a fixed plot grid; each
  building is a `<button>` positioned on its plot, using pre-rendered pixel-art sprites
  (`image-rendering: pixelated`) with a visible focus ring and an accessible name
  ("<company name>, <status>"). An isometric look comes from the sprites and positioning, not
  from a canvas engine.
- **Rationale**: FR-009 and Constitution VII require pointer and keyboard selection, a visible focus
  indicator, and screen-reader labels. DOM buttons provide these natively. The largest city in
  this feature is 100 static buildings, which the DOM handles easily. The renderer consumes a
  typed view model only (see [contracts/city-view-model.md](contracts/city-view-model.md)), so
  it can later be replaced by a canvas engine without changing business logic.
- **Alternatives considered**: PixiJS or Phaser on a canvas (better for heavy animation, which is
  out of scope; requires a parallel accessibility layer for every building); CSS-only grid
  without sprites (does not meet the pixel-art requirement).

## R5. Authentication and session strategy

- **Decision**: email and password for the single owner account. The account is created by an
  operator command (`owner:create`) during setup; the application exposes no sign-up endpoint.
  Passwords are hashed with Argon2id. Sessions are stored server-side in PostgreSQL and referenced
  by a random opaque token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Sessions expire after
  12 hours without use and 30 days after sign-in at the latest; sign-out deletes the session
  (FR-040). Passwords need at least 12 characters and are checked against a bundled list of
  commonly used passwords (FR-039). Sign-in is blocked for 15 minutes for an email after 5 failed
  attempts within 15 minutes; the count comes from the security events table (R16), so no extra
  store (such as Redis) is needed. Lost passwords are reset by the operator command
  `owner:reset-password`, which also deletes every session of the owner (FR-005).
- **Rationale**: the clarified scope is a private instance with one owner (FR-004, FR-005). A
  server-side session can be revoked immediately and keeps no credential in the browser beyond an
  opaque token. No third-party identity provider is needed, so no external integration has to be
  verified for this feature.
- **Alternatives considered**: external identity provider or OAuth (adds an external dependency
  without a requirement for it); stateless JWT in a cookie (cannot be revoked without a deny
  list); an authentication framework that includes public sign-up flows (must be disabled and
  audited, more surface than needed).
- **CSRF**: `SameSite=Lax` plus a required `Origin`/`Host` match on every state-changing request.

## R6. Authorization and tenant isolation

- **Decision**: every company access goes through a single `CompanyAccessPolicy` that checks a
  `CompanyPermission(accountId, companyId, role)` row. In this feature the only role is `OWNER`,
  created together with the company in the same transaction. Repository functions for company-owned
  data require the acting account id and filter through the permission join; there is no
  unscoped "find company by id" function. Missing and forbidden companies return the same `404`.
- **Rationale**: implements the clarified FR-004 ("only the owner now, ready for roles"): adding a
  role later means adding a role value and policy rules, not rewriting access checks.
  Server-side enforcement satisfies Constitution I.
- **Alternatives considered**: `ownerId` column on company (simplest, but every check must be
  rewritten when roles arrive); PostgreSQL row-level security (strong, but adds operational and
  migration complexity before a second account even exists; can be added later as defense in depth).

## R7. Validation and API contracts

- **Decision**: REST over JSON. Request and response schemas are defined once with Zod in
  `packages/contracts` and used by both the web forms and a NestJS validation pipe. Errors use
  `application/problem+json` (RFC 9457) with field-level details. The HTTP contract is documented
  in [contracts/openapi.yaml](contracts/openapi.yaml).
- **Rationale**: one schema guarantees that client and server validation agree (FR-014) and gives
  shared TypeScript types (Constitution VIII).
- **Alternatives considered**: `class-validator` DTOs (NestJS default, but cannot be shared with
  the web forms without duplication); GraphQL (no need for flexible querying in this feature).

## R8. Concurrent edits

- **Decision**: optimistic concurrency. Each company has an integer `version`. Every update and
  lifecycle transition sends the `version` it was based on; the update only applies when the
  stored version matches, and otherwise returns `409 Conflict`.
- **Rationale**: implements FR-019 and the two-tab edge case without locks.
- **Alternatives considered**: last write wins (violates FR-019); pessimistic locks (poor fit for
  web forms that stay open).

## R9. Audit trail

- **Decision**: an append-only `audit_entries` table written in the same database transaction as
  the change it records. Each entry stores actor, timestamp, action, company, request
  correlation id, and the changed fields (before/after values, never credentials or file
  contents). A migration-installed trigger rejects `UPDATE` and `DELETE` on the table. Entries are
  kept as long as the company exists (this feature never deletes companies).
- **Rationale**: same-transaction writes satisfy FR-017 and SC-006 (no change without an entry,
  no entry without a change). The trigger makes "cannot be edited or deleted" enforceable.
- **Alternatives considered**: writing audit events asynchronously through a queue (can lose
  entries and needs Redis, rejected in R2); event sourcing (far beyond the feature's needs).

## R10. City layout and building placement

- **Decision**: the city is a grid of numbered plots. When a company is created, it takes the
  lowest free plot index; archived companies keep their plot. A unique constraint on
  `(cityId, plotIndex)` prevents two buildings on one plot; on a collision from concurrent
  creation, the transaction retries with the next free index. The mapping from plot index to grid
  coordinates is a pure function in the domain layout module (fixed column count for layout v1).
- **Rationale**: implements the clarified FR-011 (automatic placement, stored positions, restore to
  the same position) and keeps positions stable across reloads and restarts (SC-004).
- **Alternatives considered**: computing positions on each load from creation order (positions
  shift when companies are archived); free x/y coordinates (only needed when the owner can move
  buildings, which is out of scope).

## R11. Logo/avatar storage

- **Decision**: logos are uploaded to the API, validated (PNG, JPEG, or WebP by content
  signature, not file extension; at most 2 MB), and stored in a private S3-compatible bucket
  behind an `ObjectStorage` adapter. They are served through an authorized API endpoint. SVG is
  not accepted. MinIO provides S3-compatible storage locally.
- **Rationale**: the adapter keeps provider details out of the domain (Constitution V). Serving
  through the API applies the same company authorization as every other read. Rejecting SVG
  avoids script injection through images.
- **Alternatives considered**: public bucket URLs (bypass company authorization); presigned direct
  uploads (more moving parts than a 2 MB upload needs).

## R12. Testing strategy

- **Decision**:
  - Unit tests (Vitest) for domain rules: lifecycle transitions, validation, name normalization,
    plot assignment, access policy.
  - Integration tests (Vitest with the API running in-process and PostgreSQL in a disposable
    container via Testcontainers) for repositories, transactions, migrations, the audit trigger,
    and every HTTP endpoint.
  - An authorization suite that, for every company endpoint, verifies a second account and an
    anonymous request cannot read, change, or list the first account's companies (SC-005).
    The second account exists only in tests.
  - End-to-end tests (Playwright) for the primary journeys, including keyboard-only navigation,
    plus automated accessibility checks with axe.
- **Rationale**: covers the business rules, permissions, tenant isolation, failure handling, and
  critical workflows that `CLAUDE.md` and Constitution VIII require.
- **Alternatives considered**: Jest (NestJS default; Vitest chosen for one runner across the
  workspace; NestJS documents Vitest usage with SWC); mocking the database in integration tests
  (would not catch transaction and constraint behavior).

## R13. Observability

- **Decision**: structured JSON logs (pino through `nestjs-pino`) with a correlation id per request
  (taken from `X-Request-Id` or generated), and redaction of cookies, `Authorization` headers,
  passwords, and session tokens. `GET /api/health` reports liveness and database/storage
  readiness.
- **Rationale**: Constitution sections "Security & Operational Standards" (health checks,
  structured logs, correlation ids, redaction).
- **Alternatives considered**: plain console logging (no structure or redaction).

## R14. Local environment and CI

- **Decision**: Docker Compose runs PostgreSQL and MinIO for development; the apps run on the host
  with `pnpm dev`. CI (GitHub Actions) runs, for every pull request: install with a frozen lockfile,
  lint (ESLint), format check (Prettier), typecheck, unit tests, integration tests, migration check
  (no pending schema drift), build, and end-to-end tests.
- **Rationale**: matches the quality gates in the Constitution.
- **Alternatives considered**: running the apps inside Compose for development (slower feedback);
  CI without integration tests (would not verify tenant isolation).
- **Note (2026-12-07)**: MinIO deleted its `minio/minio` and `minio/mc` images from Docker Hub
  in September 2026, and Quay no longer serves them anonymously. Compose and the integration tests
  use Chainguard's free, maintained build of the same server (`cgr.dev/chainguard/minio`), which
  also ships `mc` for the bucket bootstrap. Nothing else changes: the API reaches it through the
  S3-compatible `ObjectStorage` adapter (R11). Integration tests start their own MinIO container
  next to PostgreSQL. The owner confirmed (2026-12-07) that the apps keep running on the host.

## R15. Performance measurement conditions

- **Decision**: targets SC-002 and SC-003 are measured against a production build running locally
  with Docker Compose services, on a database seeded with one owner and 100 companies. City load
  (navigation until every building is interactive) is measured with Playwright over 20 loads.
  API reads and updates are measured with 200 sequential requests per operation. The p95 is
  reported. Cold starts (first request after process start) are excluded.
- **Rationale**: gives the reproducible conditions the spec requires before the targets can be
  verified.
- **Alternatives considered**: measuring in a hosted staging environment (none exists yet; can be
  added when deployment is planned).

## R16. Security events

- **Decision**: an append-only `security_events` table, separate from company audit entries,
  recording sign-in success, sign-in failure, sign-in block, sign-out, and password reset
  (FR-041). It stores the event type, the account when known, the normalized attempted email for
  failures, the request origin address, the correlation id, and the time. The same kind of
  trigger as R9 rejects `UPDATE` and `DELETE`. Failed-attempt counting for the sign-in block
  (FR-040) queries this table.
- **Rationale**: the Constitution requires every sensitive operation to be auditable. Company audit
  entries belong to a company; sign-in events belong to the instance, so they need their own
  table. Reusing it for the block count avoids adding Redis in this feature (R2).
- **Alternatives considered**: logging sign-in events only to the application log (not durable or
  queryable as an audit trail); storing them as company audit entries (they have no company);
  an in-memory failure counter (lost on restart, wrong with several API instances).
- **Retention**: kept indefinitely in this feature; a retention policy can be added later.
