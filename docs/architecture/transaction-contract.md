| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Blueprint | 2026-04-14 | This document |

# Transaction Contract

This document defines the Phase 1 transactional contract for queries, mutations, internal actions, the change log, and audit records in XERIUM. Goal: every write path stays deterministic, auditable, and compatible with the polling sync model.

## Core Rules

- Queries do not mutate durable state.
- Mutations are the only external write path for durable business changes.
- Internal actions may perform system work, but must not bypass audit and authorization policy.
- Change-log append happens in the same transaction as the authoritative mutation.
- Audit records are written in the same transaction when the action is security-sensitive or control-plane relevant.
- Sync fan-out happens only after commit.

## Query Contract

Queries must:

- read from committed state only
- be side-effect free
- respect team, project, and environment scope
- return stable shapes for same inputs and same committed state
- never write to `change_log` or `audit_records`

Queries may:

- read denormalized or derived views
- paginate
- include correlation metadata in logs outside the database transaction

## Mutation Contract

Mutations must:

1. validate input before opening transaction
2. resolve actor and authorization scope
3. open one database transaction
4. write authoritative tables
5. append change-log event in same transaction
6. append audit record in same transaction when required
7. commit once
8. return canonical committed result

Mutations must not:

- emit websocket payload before commit
- partially write business data without matching event semantics
- depend on client-side optimistic state for correctness

## Internal Action Contract

Internal actions are for:

- deployment orchestration
- background maintenance
- replay and reconciliation
- admin automation

Internal actions must:

- run under explicit actor type such as `system` or `service_account`
- record audit evidence when they change state or permissions
- use same change-log rules as normal mutations when they alter subscribed data
- declare whether they are retry-safe

## Transaction Shapes

### Runtime Mutation

```text
validate input
-> authorize actor
-> begin transaction
-> write business rows
-> append runtime change-log event
-> append audit record when needed
-> commit
-> sync engine polls committed event
-> websocket fan-out
```

### Control-Plane Mutation

```text
validate admin command
-> authorize admin role
-> begin transaction
-> write project/team/auth config rows
-> append admin or auth change-log event
-> append audit record
-> commit
-> downstream reads observe committed state
```

## Required Database Fields

Every committed mutation event should preserve enough context for replay and investigation:

- `team_id` when state is team-scoped
- `project_id` when state is project-scoped
- `environment_id` when state is environment-scoped
- `event_type`
- `entity_type`
- `entity_id`
- `actor_type`
- actor identifier when available
- `request_id` or correlation identifier when available

## Idempotency And Retries

- Mutations exposed to clients should support idempotency where repeated submits are plausible.
- Retry-safe internal actions must deduplicate using stable identifiers or prior state checks.
- Duplicate delivery in sync layer is acceptable if consumers reconcile by committed identity and version.
- Transactions must fail closed on unique-constraint or scope-constraint violations.

## Error Contract

- validation errors fail before transaction and return non-500 responses
- authorization failures fail before write and produce audit evidence where appropriate
- database constraint failures roll back entire transaction
- change-log or audit write failure rolls back entire transaction
- websocket delivery failure does not roll back committed data

## Phase 1 Scope Notes

- Current day-1 task mutation already follows the basic `row + change_log in one transaction` rule.
- Full query, mutation, and internal-action runtime framework belongs to Phase 2.
- Phase 1 locks the contract so later runtime implementation does not drift.

## Read Next

- [Data model](./data-model.md)
- [Event taxonomy](./event-taxonomy.md)
- [Change-log model](./change-log.md)
- [Migration strategy](../developer/migrations.md)
