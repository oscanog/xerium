| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, DBA, project manager | Current | 2026-04-14 | `infra/terraform/modules/xerium_single_tenant/`, `src/db/schema.sql`, `docs/operations/overview.md` |

# Database Safety And Recovery Model

Task 7.3 baseline defines backup, PITR, migration safety, restore threshold, and pool sizing posture for cloud deployment.

## Baseline Safety Rules

- Cloud SQL uses private IP only
- PITR enabled
- automatic backups enabled
- app traffic must go through PgBouncer
- proxy path is Cloud Run sidecar -> Cloud SQL Auth Proxy -> Cloud SQL
- destructive schema change needs backup note and restore plan before merge

## Recovery Targets

- `Current baseline target`
  RPO: up to backup plus transaction-log retention window
- `Current baseline target`
  RTO: restore measured in tens of minutes, not seconds

These are operational targets, not contractual SLA.

## Migration Safety

- migrations apply forward only by default
- destructive DDL needs explicit rollback note
- schema and app image promotion stay paired in release evidence
- run migration in `dev`, then `stage`, then `prod`
- never combine destructive migration with untested restore path

## Restore Threshold

Use PITR restore when:

- destructive schema hit live data
- operator action deleted critical data
- corruption cannot be repaired by forward-fix
- write path broke transactional integrity and replay is unsafe

Use forward fix when:

- app bug can be patched without data loss
- index, flag, or config issue caused incident
- schema change is additive and reversible by next migration

## Pool Sizing Posture

Starting posture:

- Cloud SQL `max_connections` flag bounded and measured
- PgBouncer `pool_mode = transaction`
- `DEFAULT_POOL_SIZE = 20`
- `MAX_CLIENT_CONN = 1000`

Sizing rule:

1. Reserve direct DB headroom for admin, migration, and restore work.
2. Keep PgBouncer default pool below measured safe backend connection count.
3. Increase Cloud Run max instances only after PgBouncer wait time and DB saturation reviewed together.

## Restore Runbook Summary

1. Freeze writes or remove public traffic.
2. Identify safe restore timestamp.
3. Create restored Cloud SQL instance from PITR.
4. Run integrity checks on restored copy.
5. Point stage-like validation workload at restored copy.
6. Approve cutback or data export path.
7. Repoint production only after smoke checks pass.

