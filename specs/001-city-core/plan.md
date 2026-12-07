# Implementation Plan: City Core & Company Management

**Branch**: `001-city-core` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-city-core/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Build the foundation of AI Creator City: a private instance with one owner who signs in, sees a
pixel-art city where each active or paused company is a building, and creates, edits, pauses,
reactivates, archives, and restores companies. Every change is validated, authorized through
per-company permissions, written with its audit entry in one transaction, and reflected in the
city only from stored data.

Technical approach: a pnpm/Turborepo workspace with a Next.js web app, a NestJS API organized as a
modular monolith, and a shared Zod contracts package. PostgreSQL (Prisma) stores all data; an
S3-compatible bucket stores logos. The city is rendered as accessible DOM buttons with pixel-art
sprites, driven by a typed view model. Redis, BullMQ, WebSockets, and media tooling are deferred to
the first feature that needs them (see [research R2](research.md)).

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js, current active LTS

**Primary Dependencies**: Next.js (App Router), React, TanStack Query, NestJS, Prisma, Zod,
nestjs-pino, an Argon2id library, an S3-compatible client. Exact versions: current stable at
implementation time, pinned in the lockfile.

**Storage**: PostgreSQL (all business data, sessions, audit); S3-compatible object storage (logos;
MinIO locally)

**Testing**: Vitest (unit and integration), Testcontainers (PostgreSQL), Playwright with axe
(end-to-end and accessibility)

**Target Platform**: Linux containers for the API; modern evergreen desktop browsers, with tablet
and mobile layouts for management screens

**Project Type**: Web application (web app + API in one workspace)

**Performance Goals**: city ready within 2 s at p95 with 100 companies; company reads, updates,
and transitions within 1 s at p95 (conditions in [research R15](research.md))

**Constraints**: one owner per instance; no public sign-up; all access decided server-side per
company; audit written in the same transaction as the change; logos ≤ 2 MB, PNG/JPEG/WebP only;
sessions 12 h idle / 30 days maximum; sign-in blocked 15 min after 5 failures in 15 min;
passwords ≥ 12 characters and not commonly used; interface in pt-BR

**Scale/Scope**: 1 owner, up to 100 companies, about 8 screens (sign-in, city, create company,
company page, company settings, archived companies, audit history, not-available sections)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constitution v1.1.0. Result before research: **PASS**. Result after design: **PASS** (details below
reflect the final design).

| Principle / standard | Status | How the design complies |
|----------------------|--------|-------------------------|
| I. Multi-company isolation | PASS | `CompanyPermission` checked by one `CompanyAccessPolicy`; repositories require the acting account; no unscoped company lookup; same `404` for missing and forbidden; dedicated authorization suite (R6, R12) |
| II. Human approval before publication | N/A | No content or publication in this feature. `PAUSED` is stored for later production features (FR-026) |
| III. Agent orchestration | N/A | No agents in this feature (FR-038) |
| IV. Modular monolith, explicit contracts | PASS | One API process with domain modules (`auth`, `companies`, `city`, `audit`, `storage`); shared Zod contracts; no microservices; unused infrastructure deferred (R2) |
| V. Integration independence | PASS | Object storage behind an `ObjectStorage` adapter. No AI or social platform integration. `primaryPlatform` is a label with no implied capability |
| VI. Asynchronous execution | N/A | No long-running operations; nothing is broadcast. State is persisted before any response |
| VII. Truthful city interface | PASS | Renderer consumes a view model built from stored data; paused state shown without implying activity; keyboard and screen-reader support; non-visual company list (contracts/city-view-model.md) |
| VIII. Spec-first, tested delivery | PASS | Reviewed spec with clarifications; Zod validation on both sides; Prisma migrations; unit, integration, authorization, and end-to-end tests (R12) |
| Security standards | PASS | Argon2id; server-side revocable sessions in `HttpOnly` cookies; origin check on writes; login rate limiting; log redaction; secrets only in `.env`/environment; audit for every sensitive change; destructive action (archive) requires confirmation |
| Security events | PASS | Sign-in success, failure, block, sign-out, and password reset recorded in an append-only `security_events` table (FR-041, R16) |
| Observability | PASS | Structured logs with correlation ids; `/api/health` with database and storage checks; audit history per company (R13) |
| Locked stack | PASS | Uses the locked stack. Redis/BullMQ, WebSockets, and FFmpeg/Remotion are deferred, not replaced (R2) |
| Workflow & quality gates | PASS | Clarify done; checklist, tasks, and analyze come next; quickstart defines the validation scenarios |

## Project Structure

### Documentation (this feature)

```text
specs/001-city-core/
├── plan.md               # This file
├── research.md           # Phase 0: decisions R1–R15
├── data-model.md         # Phase 1: entities, rules, lifecycle
├── quickstart.md         # Phase 1: setup and validation scenarios
├── contracts/
│   ├── openapi.yaml      # HTTP API contract
│   └── city-view-model.md # Contract between the web app and the city renderer
├── checklists/
│   └── requirements.md   # Spec quality checklist
├── spec-draft-v1.0.0.md  # Original draft, kept for reference
└── tasks.md              # Phase 2 (/speckit-tasks; not created by this command)
```

### Source Code (repository root)

```text
apps/
├── web/                          # Next.js app
│   ├── src/app/                  # Routes: (auth)/sign-in, city, companies/[companyId]/..., archived
│   ├── src/features/city/        # City page, view-model mapping, renderer (DOM + sprites)
│   ├── src/features/companies/   # Forms, company page, lifecycle actions, audit history
│   ├── src/lib/api/              # Typed API client and TanStack Query hooks
│   ├── src/i18n/                 # pt-BR interface text and date/number formatting (FR-042)
│   ├── src/components/states/    # Loading, empty, error, unavailable, not-available-yet states
│   ├── public/sprites/           # Pixel-art building variants and themes (+ LICENSES.md)
│   └── tests/                    # e2e/ (Playwright) and perf/ (city load timing)
└── api/                          # NestJS app (modular monolith)
    ├── prisma/                   # schema.prisma, migrations/, seed scripts
    ├── src/modules/auth/         # Login, sessions, guards, security events, owner commands
    ├── src/modules/companies/    # Domain (lifecycle, validation, access policy), service, controller
    ├── src/modules/city/         # City query, plot assignment, layout function
    ├── src/modules/audit/        # Audit writer (transactional) and history query
    ├── src/modules/storage/      # ObjectStorage port + S3-compatible adapter
    ├── src/modules/health/       # Health checks
    ├── src/common/               # Validation pipe, problem+json filter, correlation id, logging
    └── tests/
        ├── unit/
        ├── integration/
        ├── authz/                # Cross-account and anonymous access suite
        └── perf/                 # API timing checks

packages/
└── contracts/                    # Zod schemas + inferred types shared by web and api

docker-compose.yml                # PostgreSQL + MinIO
turbo.json, pnpm-workspace.yaml, .env.example
.github/workflows/ci.yml
```

**Structure Decision**: web application layout in a pnpm/Turborepo workspace (R1). Business rules
live in `apps/api/src/modules/*/domain` as framework-free functions so they are unit-testable
without NestJS, PostgreSQL, or the renderer. The web app holds no business rules beyond input
validation from `packages/contracts`. Background workers are not created until a feature needs
them.

## Complexity Tracking

No Constitution violations to justify. The deferral of Redis/BullMQ, WebSockets, and media tooling
follows Principle IV (no unnecessary dependencies) and is recorded in [research R2](research.md).
