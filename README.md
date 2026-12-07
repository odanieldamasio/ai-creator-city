# AI Creator City — Context Pack for Claude Code

**Version:** 1.0.0  
**Status:** Product foundation / draft specifications  
**Language:** Product and engineering documentation in English; conversations may be in Portuguese.

## Purpose

This repository context defines AI Creator City: a multi-company AI content-production platform presented as a pixel-art city management simulation.

The owner manages companies (each representing a content channel), supervises specialized AI agents, reviews finished videos, and explicitly approves publication.

## Locked product decisions

- **Interface:** pixel-art city, with a 2D/isometric presentation.
- **Autonomy:** agents automate production, but human approval is mandatory before publication.
- **Media production:** hybrid (AI-generated images/video, voice generation, licensed/owned media, automated editing).
- **Scale:** multiple independent companies from the initial architecture.
- **Stack direction:** Next.js + React + TypeScript, NestJS, PostgreSQL, Prisma, Redis + BullMQ, WebSockets, S3-compatible object storage, FFmpeg/Remotion, Docker.
- **Agent architecture:** central orchestrator coordinating company-level production and specialist agents.
- **Architecture style:** modular monolith initially, with independently scalable background workers. Do not begin with distributed microservices without evidence.

## Important distinction

The city/game UI is a visualization and control surface. It is not the execution engine. Backend services and workers must continue running when the browser is closed. Visual agent states must reflect persisted backend execution states, not decorative guesses.

## Documents

- `.specify/memory/constitution.md`: non-negotiable engineering principles.
- `specs/001-city-core/spec.md`: first product feature specification.
- `specs/001-city-core/plan.md`: placeholder to be generated after clarification and technical planning.
- `specs/001-city-core/tasks.md`: placeholder to be generated after planning.

## Instructions for Claude

1. Read this README and the Constitution before changing architecture or code.
2. Treat locked product decisions as requirements unless the owner explicitly changes them.
3. Do not implement future features merely because they appear in the roadmap.
4. Before implementing a feature, ensure there is a reviewed specification, technical plan, tasks, and acceptance criteria.
5. Prefer small, verifiable increments.
6. Never claim a platform API supports a capability without checking its current official documentation and permission requirements.
7. Never bypass human approval for publication.
8. Never put OAuth tokens, API keys, or secrets in frontend code, logs, fixtures, or committed files.
9. Ask concise clarification questions when a decision materially affects architecture, security, cost, or scope.
10. Keep docs and tests synchronized with implementation.
