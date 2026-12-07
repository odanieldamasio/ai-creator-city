# AI Creator City Constitution

AI Creator City is a multi-company AI content-production platform presented as a pixel-art city
management simulation. Each company represents a content channel or media brand operated by
specialized AI agents. The owner supervises the operation, configures production policies,
reviews generated content, and authorizes publication. The platform MUST support multiple
independent companies from its initial architecture.

Guiding principle: build an autonomous content-production city, not a collection of disconnected
AI automations. Prioritize reliability, traceability, controlled autonomy, modularity, security,
and long-term scalability.

## Core Principles

### I. Multi-Company Isolation (NON-NEGOTIABLE)

- Every company MUST have an isolated business context.
- Company-owned records MUST be scoped by company identity.
- Cross-company data access MUST be explicitly authorized.
- Company configurations, social accounts, production policies, and budgets MUST remain
  independent.
- Authorization and tenant scoping MUST be enforced server-side, not only in the UI.

Rationale: companies are independent channels with their own credentials and budgets. A leak
between companies breaks trust, cost attribution, and platform account safety.

### II. Human Approval Before Publication (NON-NEGOTIABLE)

- Generated videos MUST require human approval before publication.
- Approval and publication MUST be separate operations.
- Rejected content MUST NOT enter the publication queue.
- Every approval MUST be recorded with actor identity, timestamp, decision, and content version.
- Revision requests MUST create a traceable revision cycle.
- No agent may approve its own content on behalf of the owner.

Rationale: agents automate production, but the owner remains accountable for everything
published on external platforms.

### III. Centralized, Observable Agent Orchestration

- AI agents MUST be coordinated by a central orchestration layer.
- Agents MUST have explicitly defined responsibilities and permitted tools.
- Agent execution MUST be task-based and observable, and MUST expose its current state.
- Agent inputs and outputs MUST follow validated contracts.
- Agents MUST NOT execute unauthorized actions.
- Agent execution MUST support retries, cancellation, timeouts, and failure recovery.
- The system MUST persist task and execution state.

Rationale: controlled autonomy requires a single place that decides, records, and can stop agent
work.

### IV. Modular Monolith with Explicit Contracts

- Business domains MUST have clear responsibilities.
- Modules MUST communicate through explicit contracts.
- Cross-module dependencies MUST be controlled.
- The system SHOULD begin as a modular monolith with independently scalable workers.
- Microservices MUST NOT be introduced without measurable operational justification.
- Premature abstraction and unnecessary dependencies SHOULD be avoided.

Rationale: a modular monolith keeps delivery fast while preserving boundaries that allow
extraction later when real load or operations require it.

### V. Integration Independence Through Adapters

- External AI providers MUST be accessed through provider adapters.
- Social platforms MUST be accessed through platform adapters.
- Provider-specific implementations MUST NOT leak into business-domain logic.
- External API failures MUST NOT corrupt internal production records.
- Platform capabilities, quotas, scopes, audits, and review requirements MUST be verified against
  official, current documentation before implementation. They MUST NOT be assumed or invented.

Rationale: providers and platform rules change often. Adapters contain that churn, and verified
documentation prevents building on capabilities that do not exist.

### VI. Asynchronous, Event-Driven Execution

- Long-running operations MUST execute asynchronously in background workers that keep running
  when the browser is closed.
- Events MUST communicate meaningful state transitions.
- Jobs MUST be idempotent wherever possible.
- Failed jobs MUST support bounded retries and dead-letter handling.
- Critical state changes MUST be persisted before being broadcast to clients.

Rationale: media production is slow and failure-prone. Durable, retryable jobs keep the
production state correct.

### VII. Truthful City Interface

- The primary interface MUST use pixel-art city-management aesthetics.
- The city is a visualization and control surface, not the execution engine. Business logic
  MUST remain independent of the rendering layer.
- The city MUST represent actual business and operational states. Real-time UI states MUST
  reflect persisted backend states.
- Decorative animations MUST NOT misrepresent system activity.
- Administrative operations MUST remain accessible outside the game interface.
- Critical alerts MUST be visually distinguishable.
- The interface MUST remain usable on desktop and adapt to tablet and mobile layouts.
- Accessibility, keyboard navigation, and readable text MUST NOT be sacrificed for the game
  aesthetic.

Rationale: the owner makes operational decisions from what the city shows, so the city must
never show a false state.

### VIII. Specification-First, Tested Delivery

- Specifications with documented acceptance criteria MUST precede implementation.
- TypeScript MUST be the primary application language.
- All external inputs MUST be validated, and shared interfaces MUST be explicitly typed.
- Business logic MUST be testable independently of infrastructure.
- Critical business rules MUST have automated tests. This includes permissions, tenant
  isolation, approval gates, failure handling, and critical workflows.
- Database changes MUST use versioned migrations. Production schema MUST NOT be altered silently.
- Code MUST follow consistent naming, linting, formatting, and type-checking conventions.
- AI-generated code MUST be reviewed and tested.

Rationale: the risks of this domain (tenant leaks, unapproved publishing, paid provider calls)
are only controlled when the expected behavior is written down and checked automatically.

## Security & Operational Standards

Security:

- OAuth credentials MUST never be exposed to the frontend.
- Secrets MUST be stored using secure secret-management practices. They MUST NOT appear in
  frontend code, logs, fixtures, or committed files.
- Authorization MUST be enforced on the backend.
- Every sensitive operation MUST be auditable.
- Publication permissions MUST be explicitly granted.
- Budget limits MUST be enforced by the backend before paid provider calls.
- Destructive operations MUST require appropriate authorization.
- Logs MUST redact credentials, tokens, and sensitive payloads.

Observability:

- Every task MUST have a traceable lifecycle and correlation identifier.
- Production failures MUST generate structured logs.
- External provider calls MUST be monitored.
- Costs MUST be attributable to companies, tasks, and providers when data is available.
- Health checks and operational metrics MUST be available for the API and workers.

Locked technology direction (changes require an amendment and owner approval):
Next.js + React + TypeScript, NestJS, PostgreSQL + Prisma, Redis + BullMQ, WebSockets,
S3-compatible object storage, FFmpeg/Remotion, Docker. Media production is hybrid: AI-generated
images and video, voice generation, licensed or owned media, and automated editing.

## Development Workflow & Quality Gates

- Every significant feature MUST have its own specification, technical plan, tasks, and
  acceptance criteria. All of them MUST be reviewed before implementation starts.
- Features follow the Spec Kit sequence: constitution, specify, clarify, plan, checklist, tasks,
  analyze, implement, converge. Clarify, checklist, and analyze are mandatory quality gates.
- Implementation MUST follow dependency order and proceed in small, reviewable task batches.
- Only the active feature's tasks may be implemented. Roadmap items outside the active spec
  MUST NOT be implemented.
- Consequential technical decisions MUST be documented, preferably as ADRs.
- Breaking changes MUST include migration plans.
- Locked product decisions MUST NOT be silently changed.

No feature is complete without:

- Acceptance criteria satisfied.
- Relevant automated tests passing.
- Authorization and tenant isolation verified.
- Error handling implemented.
- Documentation updated.
- No unresolved critical security issues.
- Spec-to-implementation consistency checked.

## Governance

- This constitution supersedes other project practices. `CLAUDE.md` and `README.md` provide
  runtime guidance and MUST stay consistent with it. If they conflict, this document prevails
  until it is amended.
- Amendments MUST be explicit: proposed in writing, approved by the owner, recorded with a
  Sync Impact Report, and committed as a versioned change. Amendments that affect existing
  specs, plans, or code MUST include a migration plan.
- Versioning follows semantic versioning:
  - MAJOR: removal or backward-incompatible redefinition of a principle or governance rule.
  - MINOR: a new principle or section, or materially expanded guidance.
  - PATCH: clarifications, wording, and typo fixes with no semantic change.
- Compliance review: every plan MUST pass the Constitution Check before research and again after
  design. Every task batch and review MUST verify compliance with Principles I, II, and VIII.
  Any deviation MUST be justified in the plan's Complexity Tracking section and approved by
  the owner.

**Version**: 1.1.0 | **Ratified**: TODO(RATIFICATION_DATE): original adoption date of v1.0.0 not recorded | **Last Amended**: 2026-12-06
