# Data Model: City Core & Company Management

**Feature**: `001-city-core` | **Date**: 2026-12-06 | **Plan**: [plan.md](plan.md)

Entities from the spec, with fields, validation, relationships, and state transitions. Field names
are the domain names; the physical schema is defined by the Prisma schema and migrations during
implementation. All ids are UUIDs. All timestamps are stored in UTC.

## Account

The single owner of the instance (FR-004, FR-005).

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key |
| email | string | Required, unique (case-insensitive), valid email, ≤ 254 chars |
| passwordHash | string | Argon2id hash; never returned by any API or logged. The password itself must have ≥ 12 characters and not be on the bundled common-password list (FR-039) |
| displayName | string | Required, 1–80 chars |
| createdAt, updatedAt | timestamp | Set by the system |

- Created only by the `owner:create` operator command. No API creates accounts.
- The password is changed only by the `owner:reset-password` operator command, which deletes every
  session of the account and records a `PASSWORD_RESET` security event (FR-005).
- The command refuses to create a second owner while one exists.

## Session

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key |
| accountId | uuid | → Account |
| tokenHash | string | Hash of the opaque cookie token; unique. The raw token is never stored |
| createdAt | timestamp | |
| lastSeenAt | timestamp | Updated on use; drives the inactivity timeout |
| expiresAt | timestamp | Absolute expiry |

- A session is valid when it exists, `expiresAt` is in the future, and `lastSeenAt` is less than
  12 hours ago. `expiresAt` is 30 days after creation (FR-040). Sign-out deletes it.

## City

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key |
| ownerAccountId | uuid | → Account; unique (one city per owner in this feature) |
| layoutVersion | int | `1` for this feature (fixed column count); allows future layouts |
| createdAt | timestamp | |

- Created together with the owner account by `owner:create`.

## Company

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key; permanent (FR-016) |
| cityId | uuid | → City |
| name | string | Required, 2–80 chars after trimming |
| nameKey | string | Trimmed, lower-cased `name`; unique per city, including archived companies (FR-015) |
| description | string? | ≤ 1,000 chars |
| brandDisplayName | string? | 1–80 chars; the interface falls back to `name` when empty |
| brandThemeId | enum | One of the predefined visual themes; default theme when not chosen |
| logoObjectKey | string? | Key in object storage; set only by the logo upload endpoint |
| contentNiche | string? | ≤ 120 chars |
| targetAudience | string? | ≤ 500 chars |
| locale | string | BCP 47 language tag (for example `pt-BR`); default `pt-BR` |
| primaryPlatform | enum? | `YOUTUBE`, `INSTAGRAM`, `TIKTOK`, `FACEBOOK`, `X`, `OTHER`. A label only: no connection or capability is implied |
| contentFormats | string[] | 0–10 items, each 1–40 chars, duplicates removed (for example "YouTube Shorts", "Reels") |
| targetFrequencyCount | int? | 1–100; informational only |
| targetFrequencyPeriod | enum? | `DAY`, `WEEK`, `MONTH`; required when `targetFrequencyCount` is set |
| publicationNotes | string? | ≤ 500 chars; informational only |
| status | enum | `ACTIVE`, `PAUSED`, `ARCHIVED` (see state machine) |
| version | int | Starts at 1; incremented on every change (optimistic concurrency, FR-019) |
| createdAt, updatedAt | timestamp | Set by the system |
| archivedAt | timestamp? | Set when archived; cleared on restore |

Indexes: unique `(cityId, nameKey)`; `(cityId, status)` for the city and list queries.

## CompanyPermission

Grants an account access to a company (FR-004).

| Field | Type | Rules |
|-------|------|-------|
| accountId | uuid | → Account |
| companyId | uuid | → Company |
| role | enum | `OWNER` (only value in this feature) |
| createdAt | timestamp | |

- Primary key `(accountId, companyId)`. Created in the same transaction as the company.
- Every company read or write is allowed only when a permission row exists for the acting
  account. In this feature, `OWNER` allows every action defined here.

## Building

Visual representation of a company (FR-007, FR-010, FR-011).

| Field | Type | Rules |
|-------|------|-------|
| companyId | uuid | Primary key, → Company (exactly one building per company) |
| cityId | uuid | → City |
| plotIndex | int | ≥ 0; assigned automatically as the lowest free index in the city |
| variantId | enum | One of the predefined building variants; chosen by the owner or assigned automatically |

- Unique `(cityId, plotIndex)`. The plot stays reserved while the company is archived, so a
  restored company returns to the same position.
- Grid coordinates are derived from `plotIndex` and the city `layoutVersion` by a pure domain
  function; they are not stored.
- Whether a building is shown, and how, is derived from the company status (FR-007, FR-008).

## AuditEntry

Append-only record of every company change (FR-033, FR-034).

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key |
| companyId | uuid | → Company |
| actorAccountId | uuid | → Account |
| action | enum | `COMPANY_CREATED`, `COMPANY_UPDATED`, `COMPANY_PAUSED`, `COMPANY_REACTIVATED`, `COMPANY_ARCHIVED`, `COMPANY_RESTORED`, `COMPANY_LOGO_CHANGED`, `COMPANY_LOGO_REMOVED` |
| changes | json | Changed fields as `{ field: { before, after } }`; logo changes record only the fact, never file contents |
| correlationId | string | Request correlation id |
| createdAt | timestamp | |

- Written in the same transaction as the change.
- A database trigger rejects `UPDATE` and `DELETE`. Index `(companyId, createdAt desc)`.

## SecurityEvent

Append-only record of sign-in activity (FR-041, research R16).

| Field | Type | Rules |
|-------|------|-------|
| id | uuid | Primary key |
| type | enum | `SIGN_IN_SUCCEEDED`, `SIGN_IN_FAILED`, `SIGN_IN_BLOCKED`, `SIGNED_OUT`, `PASSWORD_RESET` |
| accountId | uuid? | → Account; set when the account is known |
| emailKey | string? | Trimmed, lower-cased attempted email; set for `SIGN_IN_FAILED` and `SIGN_IN_BLOCKED` |
| ipAddress | string? | Request origin address; null for operator commands |
| correlationId | string? | Request correlation id; null for operator commands |
| createdAt | timestamp | |

- Never contains passwords or session tokens.
- A database trigger rejects `UPDATE` and `DELETE`. Index `(emailKey, type, createdAt)` for the
  sign-in block query: blocked when there are ≥ 5 `SIGN_IN_FAILED` events for the `emailKey` in
  the last 15 minutes, for 15 minutes after the fifth failure (FR-040).

## Company lifecycle

```text
            create (default)          create (initialStatus = PAUSED)
                 │                                │
                 ▼                                ▼
            ┌─────────┐   pause    ┌─────────┐
            │ ACTIVE  │ ─────────► │ PAUSED  │
            │         │ ◄───────── │         │
            └────┬────┘ reactivate └────┬────┘
                 │ archive              │ archive
                 ▼                      ▼
            ┌───────────────────────────────┐
            │           ARCHIVED            │
            └───────────────┬───────────────┘
                            │ restore
                            ▼
                         PAUSED
```

| From | Action | To | Extra rules |
|------|--------|----|-------------|
| — | create | `ACTIVE` or `PAUSED` | Default `ACTIVE` (FR-022) |
| `ACTIVE` | pause | `PAUSED` | |
| `PAUSED` | reactivate | `ACTIVE` | |
| `ACTIVE`, `PAUSED` | archive | `ARCHIVED` | Requires explicit confirmation (FR-025); sets `archivedAt` |
| `ARCHIVED` | restore | `PAUSED` | Clears `archivedAt`; building returns to its plot |

- Any other action from any state is rejected with `409` and the status does not change (FR-023).
- Archived companies are read-only: edits and logo changes are rejected until restored.
- Every transition increments `version` and writes an audit entry in the same transaction.

## Relationships

```text
Account 1 ── 1 City 1 ── * Company 1 ── 1 Building
   │                        │
   └── * CompanyPermission * ┘
Account 1 ── * Session
Account 1 ── * SecurityEvent (accountId optional)
Company 1 ── * AuditEntry * ── 1 Account (actor)
```
