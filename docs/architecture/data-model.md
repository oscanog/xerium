| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Blueprint | 2026-04-14 | This document |

# Data Model

This schema is the Phase 1 canonical PostgreSQL model for XERIUM. It keeps the current day-1 `tasks` and `change_log` compatibility surface, while introducing the real product boundary model for teams as tenant boundaries, projects, auth, deployments, and auditability.

## Boundary Model

- `team` is the tenant boundary.
- `project` is the product boundary inside a team.
- `environment` is the runtime boundary inside a project.
- `deployment` is a release record tied to one environment.
- `user` and `identity` are global account objects.
- `membership` tables connect users to teams and projects.
- `project_auth_providers` stores per-project auth configuration metadata.

That means one deployment can hold one team with many projects, and each project can carry multiple environments without cross-team data leakage in normal operation.

## Table Groups

- Core access: `users`, `identities`, `team_memberships`, `project_memberships`
- Product structure: `teams`, `projects`, `environments`, `deployments`
- Auth material: `sessions`, `api_keys`, `service_accounts`, `service_account_keys`
- Auth configuration: `project_auth_providers`
- Observability and control: `audit_records`, `change_log`

## Deletion Rules

- Tenant, project, environment, and service-account rows are soft-deleted with `deleted_at` or status changes.
- Sessions, API keys, and service-account keys are revoked first, then can be hard-deleted after retention if needed.
- Identities are disabled or deleted only after offboarding and retention review.
- `audit_records` and `change_log` are append-only. They are not updated in normal flow.

## Change-Log Compatibility

The existing `change_log` table stays as the ordered mutation feed for realtime sync.

- `entity_type` and `entity_id` remain the primary compatibility columns.
- `tenant_scope` stays as the deployment-scoped routing label for sync and operational filtering.
- `team_id`, `project_id`, and `environment_id` add narrow filtering without breaking current readers.
- `audit_records` may point at `change_log` through `change_id` when a mutation also needs audit traceability.

## Design Rationale

- UUIDs are used for product objects so object identity stays stable across environments and future migration work.
- Composite foreign keys keep `project -> team` and `environment -> project` aligned instead of relying only on application discipline.
- Soft delete is used for boundary objects because offboarding and audit retention matter more than aggressive row removal.
- Separate session, API key, and service-account tables keep human and machine access paths distinct.
- The schema is project-aware by default, but still simple enough for a single-tenant deployment to operate cleanly.

## Notes

- The `tasks` table is only here for the current day-1 app path.
- New product work should use the team/project/environment model, not the bootstrap task demo.
