# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# AI Creator City — Claude Code Instructions

Read `README.md` and `.specify/memory/constitution.md` before making architectural or implementation changes.

## Current repository state
- Workspace (pnpm + Turborepo): `apps/web` (Next.js 16), `apps/api` (NestJS 12, ESM), `packages/contracts` (Zod 4, built to `dist/`). Phases 1–4 are done (Setup, Foundational, US1 sign-in and city, US2 create company: the MVP); next is Phase 5 (US3) — see `specs/001-city-core/tasks.md` for checked tasks. Integration tests start PostgreSQL and MinIO (`cgr.dev/chainguard/minio`; MinIO left Docker Hub) with Testcontainers.
- Commands (from the repo root): `pnpm dev`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm build`. One package: `pnpm --filter api <script>` (`api`, `web`, `@ai-creator-city/contracts`). One test file: `pnpm --filter api exec vitest run <path>`. Prisma: `pnpm --filter api prisma <command>`.
- API unit tests live in `apps/api/tests/unit/`; integration and authz tests in `apps/api/tests/{integration,authz}/` use `vitest.integration.config.ts` and a Testcontainers PostgreSQL (needs Docker access). Web unit tests sit next to the source (`*.test.ts(x)`); e2e tests in `apps/web/tests/e2e/` (one worker, files in order; they run on ports 3100/4100 against a `<db>_e2e` database, so `pnpm dev` can stay up).
- TypeScript is pinned to 6.0 (typescript-eslint does not support 7.x yet) and Prisma to 7.10 (the npm `latest` tag is an 8.0 RC). Build scripts allowed for dependencies are listed under `allowBuilds` in `pnpm-workspace.yaml`.
- Active feature: `specs/001-city-core/` (City Core & Company Management). Spec, plan, research, data model, contracts, and `tasks.md` (T001–T111) are written and being implemented in small batches. Pointer file: `.specify/feature.json`.
- `docs/DEVELOPMENT-WORKFLOW.md` defines the Spec Kit sequence: constitution → specify → clarify → plan → checklist → tasks → analyze → implement (small batches) → converge. Clarify, checklist, and analyze are mandatory quality gates for this project.
- Spec Kit (v1.4.8, `sh` scripts) lives at the repo root (`.specify/`, `.claude/skills/speckit-*`). Commands use the `-` separator (`/speckit-tasks`, not `/speckit.tasks`). The nested `ai-creator-city/` directory is a leftover copy from the first `specify init` and is not used.
- Custom checklists in `specs/001-city-core/checklists/` are reviewer-owned: only the owner (or Claude when explicitly asked) marks items `[x]`.
- pnpm is installed under `~/.local/share/pnpm`, which is only on the PATH of login shells: run it through `bash -lc 'pnpm …'` in non-login shells.
- Git: remote `origin` is GitHub `odanieldamasio/ai-creator-city`. `main` holds the reviewed documentation baseline; feature work happens on its own branch (`001-city-core`). Commit and push only when the owner asks.

## Core architectural principle
The pixel-art city is a visualization and control surface, not the execution engine. Orchestration, agents, and media jobs run in backend services/workers that keep running with the browser closed. City/agent visuals must reflect persisted backend state (persist first, then broadcast over WebSockets), never decorative guesses. Provider-specific AI and social-platform code stays behind adapters, outside domain logic.

## Product decisions (locked)
- Pixel-art city-management interface.
- Multiple independent content companies from the initial architecture.
- Central orchestrator coordinates company production and specialist agents.
- Hybrid audiovisual production.
- Human approval is mandatory before any social-platform publication.
- Recommended stack: Next.js/React/TypeScript, NestJS, PostgreSQL/Prisma, Redis/BullMQ, WebSockets, S3-compatible storage, FFmpeg/Remotion, Docker.
- Start with a modular monolith and independently scalable workers; do not prematurely split into microservices.

## Engineering rules
- Follow the project Constitution.
- Do not implement a feature without a reviewed spec, plan, tasks, and acceptance criteria.
- Keep business logic independent of the pixel-art rendering layer.
- Enforce company ownership and authorization on the backend.
- Validate all external input and use explicit typed contracts.
- Add tests for business rules, permissions, tenant isolation, failure handling, and critical workflows.
- Use database migrations; never silently alter production schema.
- Never expose OAuth tokens, API keys, or secrets in frontend code, logs, fixtures, or commits.
- Check official, current provider/platform API documentation before implementing integrations.
- Do not invent platform capabilities, quotas, permissions, or publication behavior.
- Keep documentation and specs synchronized with code.

## Working protocol
1. Inspect the repository and current git status before changing files.
2. Identify the active feature spec and read its Constitution, spec, plan, tasks, and relevant contracts.
3. If requirements are ambiguous or conflicting, ask before implementing.
4. Implement only the requested task or explicitly agreed task group.
5. Run relevant tests, type checks, lint, and build checks.
6. Summarize changed files, commands run, test results, remaining risks, and incomplete work.
7. Do not claim success when a command or test was not actually run.

## Communication
- Respond to the owner in Brazilian Portuguese unless asked otherwise.
- Keep code, identifiers, API contracts, and technical documentation in English.
- Explain important trade-offs and ask before changing locked product decisions.
- Do not implement future roadmap items as part of the current feature.
