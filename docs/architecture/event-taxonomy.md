| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Blueprint | 2026-04-14 | This document |

# Event Taxonomy

This document defines the Phase 1 event vocabulary for XERIUM's runtime, admin, and auth surfaces. The goal is to keep event names, payloads, ordering, and compatibility rules stable while the new core model is introduced on Bun, Hono, Cloud Run, PostgreSQL, PgBouncer, and the change-log based sync path.

## Scope

Phase 1 event taxonomy covers:

- runtime events emitted by business mutations and read-side reconciliation
- admin events emitted by control-plane actions
- auth events emitted by identity, session, and tenant-scope changes
- sync events produced by the change-log polling pipeline for client fan-out

Out of scope for this first version:

- domain-specific business events for every future product module
- cross-region replication events
- offline-first client queue events

## Event Envelope

All events should share a stable envelope so runtime, admin, and auth streams can be consumed by the same tooling.

| Field | Purpose | Rule |
| --- | --- | --- |
| `event_id` | Unique event identifier | Immutable, globally unique |
| `event_type` | Human-readable event name | Lowercase, dot-delimited |
| `event_version` | Schema version | Increment only on breaking payload change |
| `occurred_at` | Commit time or authoritative creation time | UTC ISO-8601 |
| `team_id` | Tenant boundary for Phase 1 | Present on team-scoped events |
| `actor_id` | Who caused the event | Present for authenticated actions |
| `subject_id` | Resource affected | Stable across retries |
| `correlation_id` | Request or workflow join key | Propagated across write and fan-out paths |
| `source` | Emitting subsystem | `runtime`, `admin`, `auth`, or `sync` |
| `payload` | Event-specific data | Backward compatible by default |

## Naming Rules

- use lowercase dot-delimited names, such as `runtime.task.created`
- keep the first segment fixed to the surface area: `runtime`, `admin`, `auth`, or `sync`
- keep the second segment aligned with the aggregate or workflow
- use past tense for committed events
- avoid command names as event names
- treat payload shape as versioned contract, not an implementation detail

## Event Families

### Runtime Events

Runtime events describe business mutations and their read-side consequences.

| Event | Meaning | Notes |
| --- | --- | --- |
| `runtime.entity.created` | New canonical record committed | Use after transactional insert |
| `runtime.entity.updated` | Existing record changed | Include changed fields only when safe |
| `runtime.entity.deleted` | Record marked removed | Prefer soft-delete semantics where possible |
| `runtime.entity.reconciled` | Read model or subscription state aligned | Useful for sync diagnostics |
| `runtime.change_log.appended` | Mutation appended to the change log | Internal audit and fan-out anchor |

Runtime events should be emitted from the same transaction boundary that writes the business row and the change-log row. The sync engine should consume committed changes only.

### Admin Events

Admin events describe control-plane actions performed by trusted operators or project leads.

| Event | Meaning | Notes |
| --- | --- | --- |
| `admin.project.created` | New project boundary created | Usually part of tenant bootstrap |
| `admin.project.updated` | Project metadata changed | Keep metadata changes auditable |
| `admin.member.invited` | Member invited to a project | Must include role intent |
| `admin.member.role_changed` | Project role changed | Required for approval trails |
| `admin.integration.configured` | External integration configured | Store reference, not secret |
| `admin.feature_flag.changed` | Feature gate toggled | Record old and new state |

Admin events are control-plane first-class records. They should remain visible in audit views and never depend on client-side state.

### Auth Events

Auth events describe identity, session, and tenant access changes.

| Event | Meaning | Notes |
| --- | --- | --- |
| `auth.user.registered` | New identity created | May be external or local |
| `auth.user.verified` | Identity verified | Separate from registration |
| `auth.session.created` | Session issued | Include device or client context where allowed |
| `auth.session.revoked` | Session invalidated | Should invalidate subscriptions quickly |
| `auth.membership.granted` | Principal added to tenant scope | Must include tenant boundary |
| `auth.membership.revoked` | Principal removed from tenant scope | Must cascade to live access checks |
| `auth.role.assigned` | Auth role assigned | Role names must be canonical |
| `auth.role.revoked` | Auth role removed | Use for emergency or lifecycle changes |

Auth events are security-sensitive. They must be write-once, auditable, and available to the control plane without exposing secrets.

## Ordering Rules

1. Auth scope changes happen before admin or runtime actions that depend on access.
2. Project or tenant bootstrap happens before member invitations or role assignment.
3. Runtime writes happen before sync fan-out.
4. Change-log append happens in the same transaction as the business mutation.
5. Sync delivery happens after commit and after poller confirmation.
6. Read-side reconciliation never becomes the source of truth.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Auth
    participant P as Admin
    participant R as Runtime
    participant D as PostgreSQL
    participant S as Sync Engine

    U->>A: authenticate
    A-->>D: write auth event
    U->>P: create project / invite member
    P-->>D: write admin event
    U->>R: perform mutation
    R-->>D: write business row + change-log row
    S->>D: poll committed changes
    S-->>U: broadcast runtime update
```

## Compatibility Rules

- additive payload fields are preferred over replacements
- breaking changes require a new `event_version`
- event names do not change for cosmetic reasons
- consumers must ignore unknown fields
- producers must not remove fields without a migration window
- old and new event shapes may coexist during rollout

## Consumer Expectations

Consumers should assume:

- at-least-once delivery at the application layer
- duplicate suppression by `event_id` or `(subject_id, event_version)` where appropriate
- tenant-scoped authorization before accepting fan-out payloads
- eventual consistency between mutation commit and subscription delivery

## Operational Uses

This taxonomy supports:

- realtime fan-out
- audit trail review
- admin activity history
- auth and session forensics
- migration replay and verification

## Read Next

- [Migration strategy and rollback guidance](../developer/migrations.md)
- [Change-log model](./change-log.md)
- [Real-time sync model](./realtime-sync.md)
