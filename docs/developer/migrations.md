| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Application engineer, platform engineer, migration owner | Blueprint | 2026-04-14 | This document |

# Migration Strategy

This guide explains how to move Phase 1 runtime, admin, and auth behavior into the new core model without losing data, access control, or realtime correctness. It assumes the current stack is Bun + Hono on Cloud Run, PostgreSQL as the source of truth, PgBouncer in the request path, and a change-log driven sync layer.

## Migration Goals

- preserve existing tenant data and access boundaries
- introduce the new event taxonomy without breaking current consumers
- keep runtime, admin, and auth changes reversible during rollout
- verify behavior with repeatable checks before and after cutover

## Migration Order

Follow this order unless a dependency forces a narrower slice:

1. establish the new event envelope and versioning rules
2. add auth primitives first: principals, memberships, tenant scope, session invalidation
3. add admin control-plane records for project bootstrap and role management
4. introduce runtime mutation events and change-log append rules
5. wire sync fan-out to the committed change log
6. backfill historical records where needed
7. switch consumers to the new canonical event names
8. retire legacy event shapes only after compatibility window closes

Auth comes first because access scope affects every later step. Runtime comes after auth and admin because it depends on stable tenant context and auditability.

## Cutover Strategy

Use a staged rollout:

| Stage | What Happens | Exit Check |
| --- | --- | --- |
| Shadow | New events are written alongside legacy behavior | No schema or auth regressions |
| Dual-write | Legacy and new paths both receive writes | Event counts and payloads match |
| Read-switch | Consumers read from the new canonical shape | Subscription and admin views stay consistent |
| Freeze | Legacy writes stop | No missing events in reconciliation |
| Remove | Legacy path is deleted later | Rollback window has expired |

This keeps the system recoverable while the new core model proves itself under real traffic.

## Rollback Rules

- keep the old read path alive until the new path passes E2E and reconciliation checks
- never drop legacy data until a backup exists and replay has been validated
- rollback should prefer switching consumers back, not rewriting history
- if auth or membership events fail validation, stop the rollout before runtime cutover
- if change-log divergence appears, pause fan-out and reconcile from the database of record
- rollback criteria must be defined before the first write is deployed

## Verification Steps

Run these checks after each stage:

1. verify auth scope matches expected memberships
2. verify admin bootstrap events are complete for the tenant
3. verify runtime mutation count matches change-log count
4. verify sync fan-out delivers only committed events
5. verify duplicate delivery does not corrupt client state
6. verify rollback restores the previous consumer path without data loss

## Failure Modes

| Failure mode | Response |
| --- | --- |
| Missing auth scope | Block write, require re-auth or membership repair |
| Admin event missing | Stop project bootstrap and replay from source of truth |
| Runtime row written without change-log row | Treat as incomplete transaction and reconcile before fan-out |
| Sync lag grows | Increase polling attention, inspect indexes, reduce fan-out pressure |
| Duplicate delivery | Deduplicate by event ID and retry-safe subject keys |
| Divergent payload shape | Freeze deployment and migrate consumer contract first |

## Rollback Checklist

- restore previous app revision on Cloud Run
- keep PgBouncer and database topology unchanged during rollback
- disable new consumer reads
- verify tenant auth still resolves
- compare change-log totals before resuming
- record the rollback reason in the release log

## Migration Ownership

- product and project decisions live with the project manager
- platform migration execution lives with platform architecture
- auth and membership correctness lives with identity engineering
- e2e validation lives with QA and release engineering

## Read Next

- [Event taxonomy](../architecture/event-taxonomy.md)
- [Developer guide](./guide.md)
- [Architecture overview](../architecture/overview.md)
