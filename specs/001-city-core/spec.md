# Feature Specification: City Core & Company Management

**Feature Branch**: `001-city-core`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Refine the existing draft SPEC 001 — City Core & Company Management
(preserved as `spec-draft-v1.0.0.md`): the owner manages multiple independent content-production
companies through an interactive pixel-art city. Each company is a content channel or media brand
that can be created, inspected, configured, edited, paused, archived, and restored, and each
active company is represented by a building in the city."

## Context

Managing several AI-powered content channels through conventional dashboards makes it hard to
understand the state of the whole operation. AI Creator City gives the owner one city where every
company has its own visual identity, building, and isolated operational context.

This feature builds the foundation only: the city, the company domain, and the company lifecycle.
It establishes the base on which later features (departments, agents, production, publishing,
analytics) will be added, without implementing any of them.

## Clarifications

### Session 2026-12-06

- Q: Can only the owner's account use a city, or can other accounts work in it with roles? → A: Only
  the owner in this feature, but every access check is a per-company permission so roles can be
  added later without rewriting access control.
- Q: How are accounts created? → A: Private instance: only the owner's account exists, created
  during installation/setup; there is no public sign-up.
- Q: Who decides where each building sits in the city? → A: Automatic: each new company takes the
  next free plot, and positions are stored so moving buildings can be added in a later feature.
- Q: Which language does the interface use? → A: Brazilian Portuguese (pt-BR), including date and
  number formats; all interface text is kept in one place so other languages can be added later.
- Q: How does the owner recover access after losing the password? → A: The instance operator
  runs a password-reset command, which also ends every open session.
- Q: Are sign-in events audited? → A: Yes. Successful sign-ins, failed sign-ins, sign-in blocks,
  sign-outs, and password resets are recorded as security events.
- Q: Is 100 companies a limit? → A: No. 100 is the volume that must be tested; no maximum is
  enforced.
- Q: How long do sessions last, and how are repeated failed sign-ins handled? → A: A session ends
  after 12 hours without use and after 30 days at most. After 5 failed sign-ins for the same email
  within 15 minutes, sign-in for that email is blocked for 15 minutes.
- Q: What password rules apply to the owner account? → A: At least 12 characters, and passwords
  on a list of commonly used passwords are rejected.
- Q: Can archived companies be edited? → A: No. They are read-only until restored.
- Q: How is each building distinguished when there are more companies than building variants?
  → A: By its name label; building variants may repeat.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and view my city (Priority: P1)

As the owner, I sign in and see my city, so that I can manage all my content companies in one
place.

**Why this priority**: every other capability depends on reaching the city securely. Without it,
no company data can be viewed or managed.

**Independent Test**: sign in with a valid account and confirm that the city is displayed (an
empty city with guidance when no companies exist). Then confirm that an unauthenticated visitor
and a different account cannot see this city's data.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they try to open the city or any company page,
   **Then** they are asked to sign in and no city or company data is revealed.
2. **Given** an owner with no companies, **When** they sign in, **Then** the city is shown with an
   empty state that explains how to create the first company.
3. **Given** an owner with active companies, **When** they sign in, **Then** the city shows every
   active company they are authorized to manage, and no others.
4. **Given** an owner signed in, **When** they request data belonging to a company they are not
   authorized to manage (for example, through a direct link), **Then** access is denied and the
   response does not reveal whether that company exists.

---

### User Story 2 - Create a company that appears in the city (Priority: P1)

As the owner, I create a company so that I can establish a new content channel, and I see it
appear as a building in my city.

**Why this priority**: companies are the core unit of the product. Creating one and seeing it in
the city is the minimum valuable slice.

**Independent Test**: create a company with only a name, confirm that it appears as a selectable
building, restart the application, and confirm that the company and its building are still there.

**Acceptance Scenarios**:

1. **Given** the owner is in the city, **When** they open the create-company flow and submit a
   valid name, **Then** the company is created with a unique identifier, status `ACTIVE`, and an
   assigned building, and it appears in the city.
2. **Given** the create-company form, **When** the owner submits without a name, or with a value
   that breaks a field rule, **Then** the form shows which fields to fix and nothing is created.
   The same rules apply if the request bypasses the form.
3. **Given** the owner chose to create the company as `PAUSED`, **When** creation succeeds,
   **Then** the company appears in the city with a paused appearance.
4. **Given** a failure during creation, **When** the owner submits, **Then** an actionable error is
   shown and no partial company, building, or audit record remains.
5. **Given** a successfully created company, **When** the application restarts, **Then** the
   company, its configuration, and its building are unchanged.

---

### User Story 3 - Open a company's management page (Priority: P2)

As the owner, I select a company's building to enter its management page and inspect its identity
and configuration.

**Why this priority**: the building is the entry point to each company. Later features (agents,
production, publishing) will attach to this page.

**Independent Test**: select a building with the pointer and with the keyboard, confirm that the
correct company page opens, then switch to another company and confirm that no data from the
first company is shown.

**Acceptance Scenarios**:

1. **Given** the city with several companies, **When** the owner selects a building by pointer or
   by keyboard, **Then** that company's management page opens.
2. **Given** a company page, **When** it loads, **Then** it shows the company's identity, status,
   and configuration, and offers navigation to overview, departments, agents, production,
   publishing, analytics, and settings.
3. **Given** a section that is not built yet (departments, agents, production, publishing,
   analytics), **When** the owner opens it, **Then** a clear "not available yet" state is shown
   instead of fabricated content.
4. **Given** the owner is viewing company A, **When** they navigate to company B, **Then** only
   company B's data is shown, with no stale data from company A at any point.

---

### User Story 4 - Edit and manage the company lifecycle (Priority: P2)

As the owner, I edit company information and pause, reactivate, archive, and restore companies,
so that the city reflects how I am actually operating each channel.

**Why this priority**: channels change over time. Lifecycle control keeps the city accurate
without losing history.

**Independent Test**: edit a company, pause it, reactivate it, archive it, confirm that it leaves
the active city and appears in the archived view, restore it, and confirm that every change is
recorded in the audit history.

**Acceptance Scenarios**:

1. **Given** an existing company, **When** the owner edits its information with valid values,
   **Then** the changes are saved, shown immediately, and recorded in the audit history.
2. **Given** an `ACTIVE` company, **When** the owner pauses it, **Then** its status becomes
   `PAUSED`, its building shows a paused appearance, and the transition is audited.
3. **Given** a `PAUSED` company, **When** the owner reactivates it, **Then** its status becomes
   `ACTIVE`.
4. **Given** an `ACTIVE` or `PAUSED` company, **When** the owner archives it after confirming the
   action, **Then** it disappears from the city, appears in the archived companies view, and all
   its data and history are kept.
5. **Given** an archived company, **When** the owner restores it, **Then** it returns to
   the city with status `PAUSED`.
6. **Given** any lifecycle transition that is not allowed (for example, pausing an archived
   company), **When** it is requested, **Then** it is rejected with an explanation and the status
   does not change.
7. **Given** a save or transition that fails, **When** the failure happens, **Then** the interface
   returns to the last saved state and tells the owner that the change was not applied.

---

### User Story 5 - Monitor the city overview (Priority: P3)

As the owner, I see a summary of my city so that I understand the overall state of my operation
at a glance.

**Why this priority**: useful once several companies exist, but not required to create or manage
them.

**Independent Test**: with a known mix of active, paused, and archived companies, confirm that the
overview counts match exactly and that metrics with no data are shown as unavailable.

**Acceptance Scenarios**:

1. **Given** companies in different states, **When** the owner views the overview, **Then** it
   shows the number of active, paused, and archived companies separately, matching stored records.
2. **Given** production metrics that do not exist yet, **When** the overview is shown, **Then**
   they appear as unavailable, and zero is shown only when zero is factually correct.

---

### Edge Cases

- The owner creates a company whose name matches an existing company of theirs (differing only by
  letter case or surrounding spaces): creation is rejected with a clear message, including when
  the existing company is archived.
- The owner opens a link to an archived company: the page opens in read-only mode with a restore
  option, and the company is not shown in the city.
- The owner opens a link to a company that does not exist or that they cannot access: the same
  "not found" response is shown in both cases.
- Two edits to the same company are submitted from two browser tabs: the second one is rejected
  as out of date instead of silently overwriting the first, and the owner is asked to reload.
- The session expires during an edit: the change is not applied, and after signing in again the
  owner is told that the change was not saved.
- The city contains 100 companies (the tested volume; no maximum is enforced): all buildings remain
  visible and selectable, and the city stays navigable.
- Someone tries to create an account through the application: the attempt is rejected (FR-005).
- An uploaded logo or avatar has an unsupported format or exceeds the size limit: it is rejected
  with a clear message and the rest of the form is kept.
- City visuals fail to load: the owner can still reach every company and the administrative
  operations through a non-visual list.

## Requirements *(mandatory)*

### Functional Requirements

Access and isolation:

- **FR-001**: System MUST require authentication for every city and company operation.
- **FR-002**: System MUST allow an operation on a company only when the requesting account is
  authorized for that company. This MUST be enforced independently of the interface used, and
  cross-company access MUST be denied by default.
- **FR-003**: System MUST give the same "not found" response for companies that do not exist and
  companies the requester cannot access.
- **FR-004**: In this feature, only the owner's account can access a city. Every access decision
  MUST be evaluated as a permission of an account on a specific company (the owner holds the
  owner permission on each of their companies), so that additional roles can be introduced later
  without changing how access is checked. Collaborators, roles other than owner, and invitations
  are out of scope.
- **FR-005**: The product runs as a private instance. The owner's account MUST be created during
  installation/setup by whoever operates the instance. There MUST be no public sign-up, and any
  attempt to create an account through the application MUST be rejected. If the owner loses the
  password, the operator MUST be able to set a new one with a command run on the instance; doing
  so MUST end every open session of the owner.

City:

- **FR-006**: System MUST provide a central city view, presented with pixel-art visuals, as the
  primary interface.
- **FR-007**: System MUST represent each `ACTIVE` and `PAUSED` company as exactly one building,
  and MUST NOT show `ARCHIVED` companies in the city.
- **FR-008**: Building appearance MUST reflect the company's stored status (active versus paused)
  and MUST NOT suggest activity that is not happening.
- **FR-009**: Buildings MUST be selectable by pointer and by keyboard, with a visible focus
  indicator and a text label that screen readers can read.
- **FR-010**: Each building MUST show the company's name as a visible label, which is what
  distinguishes companies in the city. Each building also has a variant from the predefined set;
  variants MAY repeat across companies.
- **FR-011**: The system MUST place each new company's building automatically on the next free
  plot of the city and MUST store that position. Building positions MUST stay the same across
  navigation, reloads, and restarts. Archiving a company MUST keep its plot reserved, so that a
  restored company returns to the same position. Moving buildings is out of scope.
- **FR-012**: Every operation available in the city MUST also be available from a non-visual
  administrative list of companies.

Companies:

- **FR-013**: Owners MUST be able to create a company with these fields: name (required, 2–80
  characters), description (optional, up to 1,000 characters), brand identity (display name,
  optional logo/avatar, visual theme), content niche, target audience, language/locale, primary
  platform (a configurable value; no platform connection), intended content formats (for example
  YouTube Shorts or Reels), and publication objectives (for example target frequency, informational
  only).
- **FR-014**: System MUST validate all fields both in the interface and when the request is
  received, and MUST apply the same rules to edits.
- **FR-015**: Company names MUST be unique within the owner's companies, ignoring letter case and
  surrounding spaces, and including archived companies.
- **FR-016**: System MUST assign every company a unique, permanent identifier.
- **FR-017**: Creating a company MUST either fully succeed (company, building assignment, and audit
  record) or leave no trace.
- **FR-018**: Owners MUST be able to edit all company fields except the identifier, unless the
  company is archived (FR-043).
- **FR-019**: System MUST reject an edit based on an outdated version of the company and tell the
  owner to reload.
- **FR-020**: Company data MUST survive application restarts unchanged.

Lifecycle:

- **FR-021**: A company MUST always be in exactly one status: `ACTIVE`, `PAUSED`, or `ARCHIVED`.
- **FR-022**: New companies MUST start as `ACTIVE` unless the owner chooses `PAUSED` at creation.
- **FR-023**: Only these transitions are allowed: `ACTIVE` → `PAUSED`, `PAUSED` → `ACTIVE`,
  `ACTIVE` → `ARCHIVED`, `PAUSED` → `ARCHIVED`, and `ARCHIVED` → `PAUSED` (restore). Any other
  transition MUST be rejected without changing the status.
- **FR-024**: Archiving MUST be reversible and MUST keep all of the company's data and history.
  This feature MUST NOT offer permanent deletion.
- **FR-025**: Archiving MUST require an explicit confirmation from the owner.
- **FR-026**: In this feature, `PAUSED` is only stored and displayed. It defines the state that
  later production features MUST respect, and it MUST NOT trigger any other behavior here.
- **FR-027**: Archived companies MUST be listed in a dedicated archived companies view, from which
  they can be inspected (read-only) and restored.

Company page and navigation:

- **FR-028**: Every company MUST have a management page showing its identity, status, and
  configuration, with navigation to overview, departments, agents, production, publishing,
  analytics, and settings.
- **FR-029**: Sections not built in this feature MUST show a clear "not available yet" state.
- **FR-030**: Owners MUST be able to move between the city, company pages, and the archived view
  without seeing data from a previously viewed company.

Overview, audit, and state consistency:

- **FR-031**: The city overview MUST show the count of active, paused, and archived companies,
  calculated from stored records.
- **FR-032**: Metrics with no data MUST be shown as unavailable and MUST NOT be estimated or
  invented.
- **FR-033**: System MUST record an audit entry for every company creation, edit, status
  transition, archive, and restore. Each entry includes the acting account, timestamp, action,
  affected company, and changed values.
- **FR-034**: Owners MUST be able to view the audit history of each company they can access.
- **FR-035**: Everything shown in the city and company pages MUST come from stored data. A change
  shown before it is confirmed MUST be reverted if the change fails.
- **FR-036**: Every screen MUST define its loading, empty, error, and unavailable states.
- **FR-037**: Management screens MUST be fully usable on desktop and MUST adapt to tablet and
  mobile layouts.

Out of scope:

- **FR-038**: This feature MUST NOT include AI agent execution, content research or script
  generation, voice, image, or video generation, video rendering, thumbnails, social platform
  account connections, publication or scheduling, analytics collection, billing or financial
  optimization, a game economy, or multiplayer or public social features.

Additions from clarification (session 2026-12-06):

- **FR-039**: The owner's password MUST have at least 12 characters and MUST NOT be on the bundled
  list of commonly used passwords. The same rule applies when the password is reset.
- **FR-040**: A session MUST end after 12 hours without use and 30 days after sign-in at the latest.
  After 5 failed sign-ins for the same email within 15 minutes, sign-in for that email MUST be
  blocked for 15 minutes, with a message that says when to try again. The response MUST NOT
  reveal whether the email belongs to an account.
- **FR-041**: System MUST record a security event for every successful sign-in, failed sign-in,
  sign-in block, sign-out, and password reset, with the time, the event type, the account when
  known, the attempted email for failures, and the request origin address. Security events MUST
  NOT contain passwords or session tokens and MUST NOT be editable or deletable by users.
- **FR-042**: The interface MUST be in Brazilian Portuguese (pt-BR), with dates and numbers in
  pt-BR format. All interface text MUST be kept in one place so other languages can be added later.
- **FR-043**: Archived companies MUST be read-only: edits and logo changes MUST be rejected with
  an explanation until the company is restored.

### Key Entities *(include if feature involves data)*

- **Owner account**: the single person who signs in and manages the instance's companies. Created
  during setup (FR-005).
- **Company permission**: the link between an account and a company that grants access. In this
  feature the only permission is "owner", held by the owner account on each of their companies
  (FR-004).
- **City**: the owner's workspace that holds their companies and the city layout. One city per
  owner in this feature.
- **Company**: a content channel or media brand. Has a permanent identifier, name, description,
  brand identity, niche, target audience, language/locale, primary platform, intended content
  formats, publication objectives, status, and creation/update times. Belongs to exactly one city.
- **Building**: the visual representation of a company in the city. Has a variant or visual
  identifier and a stored plot position assigned automatically. Exactly one per company; it is retained but hidden
  while the company is archived.
- **Security event**: an append-only record of a sign-in, failed sign-in, sign-in block, sign-out,
  or password reset (FR-041). It cannot be edited or deleted by users.
- **Audit entry**: an append-only record of a change to a company (acting account, timestamp,
  action, company, changed values). It cannot be edited or deleted by users.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An owner can create a company with only the required information in under 1 minute,
  and it appears in the city right after creation.
- **SC-002**: An owner can create and manage at least 100 companies. With 100 companies, the city
  view is ready to use within 2 seconds in 95% of loads, under the test conditions defined in the
  plan.
- **SC-003**: Opening, saving, or changing the status of a company completes within 1 second in
  95% of cases, under the same test conditions.
- **SC-004**: 100% of companies, building positions, and audit entries are unchanged after an
  application restart.
- **SC-005**: 0 successful cross-company accesses in an authorization test suite that attempts to
  read, edit, transition, and list other accounts' companies through every available operation.
- **SC-006**: 100% of company creations, edits, and status transitions have a matching audit entry.
- **SC-007**: Every action in the city can be completed using only the keyboard.
- **SC-008**: In 100% of checks, the status, counts, and buildings shown match the stored records.
- **SC-009**: A first-time owner can sign in, create a company, open its page, and archive and
  restore it without help on their first attempt.

## Assumptions

- The instance has one owner and one city in this feature. Multiple cities are out of scope.
- The product is a web application used mainly on desktop browsers. Tablet and mobile are
  supported for management screens, with the city view adapting as far as practical.
- Sign-in follows standard practice for web applications. The specific method is a planning
  decision, provided it respects FR-004 (owner only), FR-005 (no public sign-up), FR-039, and
  FR-040.
- No maximum number of companies is enforced. 100 companies is the volume used for testing.
- A new company's language/locale defaults to `pt-BR` when the owner does not choose one.
- The list of commonly used passwords is bundled with the application from a source whose license
  allows redistribution.
- Restoring an archived company returns it to `PAUSED`, as defined in the draft, so that it never
  becomes active without the owner choosing so.
- Permanent deletion of companies is out of scope; archiving is the only removal.
- Logo/avatar uploads accept common image formats up to 2 MB.
- Audit entries are kept for as long as the company exists, including while it is archived.
- Building variants come from a predefined set supplied with the application. Custom building art
  is out of scope.
- Performance targets are measured under conditions documented in the plan and exclude cold starts
  and network conditions outside the system's control.
- This feature depends on: a sign-in foundation, persistent storage, the city rendering, the
  company domain, and authorization and audit capabilities. All of them are built as part of this
  feature unless the plan finds an existing one to reuse.
