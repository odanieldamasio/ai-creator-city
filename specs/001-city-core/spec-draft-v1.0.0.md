# SPEC 001 — City Core & Company Management

**Feature ID:** 001-city-core  
**Version:** 1.0.0  
**Status:** Draft — requires clarification and technical plan  
**Priority:** Critical

## 1. Overview

Build the foundational city-management experience for AI Creator City.

The system must allow the owner to manage multiple independent content-production companies through an interactive pixel-art city interface.

Each company represents a content channel or media brand. The owner must be able to create, inspect, configure, edit, pause, archive, and restore companies.

The city must visually represent companies and provide access to their management interfaces.

## 2. Problem statement

Managing multiple AI-powered content channels through conventional dashboards creates operational complexity and makes it difficult to understand the state of the overall operation.

AI Creator City provides a centralized city-management experience where every company has a visual identity, building, and independent operational context.

## 3. Goals

- Provide a centralized city dashboard.
- Support multiple companies from the initial architecture.
- Represent each active company as a building in a pixel-art city.
- Allow company creation and configuration.
- Provide an individual management page for each company.
- Establish the foundation for future departments, agents, workflows, and content production.
- Ensure the visual interface reflects persisted application data.
- Enforce server-side authorization and company data isolation.

## 4. User stories and acceptance criteria

### US-001: Access the city

As the owner, I want to access my city so that I can manage all my content companies in one place.

Acceptance criteria:
- The owner can authenticate.
- The city dashboard is displayed after authentication.
- The dashboard displays all active companies the owner is authorized to manage.
- Empty states are presented when no companies exist.
- Unauthorized users cannot access city data.

### US-002: Create a company

As the owner, I want to create a company so that I can establish a new content channel.

Company information:
- Name (required).
- Description.
- Brand identity (name, optional logo/avatar and visual theme).
- Content niche.
- Target audience.
- Language/locale.
- Primary platform (initially a configurable value; platform connection is out of scope).
- Intended content formats (e.g. YouTube Shorts, Reels).
- Publication objectives (e.g. target frequency; informational only in this feature).

Acceptance criteria:
- The owner can create a company through a dedicated interface.
- Required fields are validated on client and server.
- Every company receives a unique identifier.
- A building representation is assigned to the company.
- The company appears in the city after successful creation.
- Company information persists after application restart.
- Failed creation displays an actionable error and does not leave partial records.

### US-003: Visualize the city

As the owner, I want to see all my companies represented as buildings in a pixel-art city.

Acceptance criteria:
- Each active company has a visual building representation.
- Buildings can be selected using pointer and keyboard interaction.
- Selecting a building opens its company details.
- Companies can have different building variants or visual identifiers.
- City layout remains consistent across navigation and reloads.
- Building appearance reflects persisted company status.
- The city rendering layer does not own business rules or authoritative state.

### US-004: Manage companies

As the owner, I want to edit, inspect, pause, archive, and restore companies.

Acceptance criteria:
- The owner can edit company information.
- The owner can inspect company details.
- The owner can pause and reactivate a company.
- The owner can archive a company.
- Archived companies are excluded from the active city view.
- Archived company records and historical data are preserved.
- Restore is available to authorized users.
- State transitions are validated on the backend and audited.

### US-005: View company details

As the owner, I want to enter a company building and inspect its management interface.

Acceptance criteria:
- Every company has an individual management page.
- The page displays its identity and configuration.
- The page provides navigation placeholders for overview, departments, agents, production, publishing, analytics, and settings.
- Future sections may display clear "not available yet" states until their modules are implemented.
- Navigation between companies does not leak data or stale company context.

### US-006: Monitor city overview

As the owner, I want to understand the overall state of my city.

Acceptance criteria:
- The dashboard displays total active companies.
- Paused and archived companies are counted separately.
- Production statistics are not fabricated; unavailable metrics are shown as unavailable or zero only when zero is factually correct.
- Statistics originate from persisted records or explicitly identified aggregates.

## 5. Functional requirements

- **FR-001 Authentication:** city and company operations require authentication.
- **FR-002 City dashboard:** provide a centralized city-management interface.
- **FR-003 Company CRUD:** support create, read, update, archive, and restore operations.
- **FR-004 Company identity:** each company has independent identity and configuration.
- **FR-005 Pixel-art interface:** the primary city view uses pixel-art visual elements.
- **FR-006 Building representation:** each active company is represented by a selectable building.
- **FR-007 Company isolation:** server-side access control prevents unauthorized cross-company access.
- **FR-008 Persistence:** company information survives application restarts.
- **FR-009 Navigation:** users can navigate between the city and company pages.
- **FR-010 Extensibility:** the company domain supports future departments, agents, workflows, social accounts, and content production.
- **FR-011 Auditability:** company creation, editing, status changes, archiving, and restoration are auditable.
- **FR-012 Responsive experience:** management interfaces work on desktop and adapt to tablet/mobile.
- **FR-013 Consistent state:** UI state is derived from backend data; optimistic updates must reconcile on failure.

## 6. Main screens

1. Authentication screen.
2. City dashboard.
3. Create company flow.
4. Company details/overview.
5. Company settings.
6. Archived companies view.

## 7. Company lifecycle

Business states:
- `ACTIVE`
- `PAUSED`
- `ARCHIVED`

Rules:
- New companies default to `ACTIVE`, unless the owner explicitly chooses otherwise.
- Pausing a company prevents future production workflows from being initiated by later production modules; this feature only stores and exposes the state.
- Archiving is a soft-delete operation.
- Restore returns an archived company to `PAUSED` by default unless a later product decision defines another safe behavior.
- Every transition is validated and audited.

## 8. Out of scope

- AI agent execution and communication.
- Automatic content research and script generation.
- Voice generation.
- Image/video generation.
- Video rendering.
- Thumbnail generation.
- Social platform OAuth integrations.
- Automatic publication and scheduling.
- Analytics collection.
- Financial optimization and billing.
- Advanced game economy.
- Multiplayer or public social features.

## 9. Non-functional requirements

### Reliability
- Company data must not be lost during normal application restarts.
- Failed operations must provide understandable errors.
- Database writes must be transactional where multiple records must change together.

### Security
- All company operations require authentication.
- Backend authorization verifies ownership/permissions.
- Cross-company access is denied by default.
- Tenant/company scoping is tested at API and data-access boundaries.

### Performance
Initial target workload (to be validated during planning):
- City dashboard p95 response time under 2 seconds for an owner with up to 100 companies, excluding cold starts and network conditions outside the system's control.
- Standard company read/update operations p95 under 1 second under documented local/staging test conditions.
- Pixel-art assets should be optimized and loaded without blocking core navigation.

### Maintainability
- Company management logic is independent of the pixel-art rendering layer.
- Future production modules integrate without rewriting city core.
- API contracts and domain validation are explicit and tested.

## 10. Success criteria

- An owner can create at least 20 companies.
- All companies persist after application restart.
- Each company has a selectable visual representation.
- Company information can be edited.
- Companies can be paused, archived, and restored.
- No unauthorized cross-company access is possible.
- Primary city navigation flows work.
- Automated tests cover critical company-management operations.
- The city accurately reflects backend state.

## 11. Dependencies

- Authentication foundation.
- Persistent data layer.
- City rendering system.
- Company-management domain.
- Authorization and audit infrastructure.

## 12. Definition of done

This feature is complete when all functional requirements and acceptance criteria are satisfied, automated tests pass, the city interface works with persisted data, authorization and tenant isolation are verified, and implementation has been checked against this specification.

No production-agent functionality is required for this specification to be considered complete.
