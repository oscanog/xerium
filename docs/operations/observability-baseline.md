| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, platform engineer, project manager | Current | 2026-04-14 | `docs/operations/overview.md`, `infra/terraform/`, `docs/operations/cloud-deployment-baseline.md` |

# Observability Baseline

This page defines the Phase 7 observability baseline for XERIUM. It is a readiness map and ownership contract. It is not yet proof that dashboards and alerts are deployed in a live cloud environment.

## Truth Boundary

- `Current`: metric, log, alert, and dashboard requirements are defined here and tied to the approved Cloud Run plus PgBouncer plus Cloud SQL topology.
- `Planned`: Terraform-backed alert and dashboard rollout, notification-channel wiring, and cost-export automation in cloud environments.
- `Target-state`: environment-specific dashboards, alert routing, and evidence capture integrated into release automation.

## Signals By Layer

| Layer | Metrics | Logs | Alert Triggers | Owner |
| --- | --- | --- | --- | --- |
| Edge | request count, 4xx or 5xx ratio, TLS errors | load balancer and WAF events | sudden 5xx jump, blocked-traffic surge, TLS failure | platform engineer |
| Cloud Run | latency, error rate, instance count, concurrency | request logs, app stderr, startup failures | sustained 5xx, high p95 latency, scale floor exhausted | platform engineer |
| PgBouncer | client wait time, pool usage, rejected clients | sidecar startup and auth errors | pool saturation, rejected-client spike | platform engineer plus DBA |
| Cloud SQL | CPU, memory, storage, connections, backup status | instance logs, query insights, failed login logs | high CPU, high storage, connection ceiling, backup failure | DBA |
| Sync engine | poll duration, backlog watermark lag, reconnect spikes | sync-loop errors, duplicate-send warnings | backlog growth, reconnect storm, repeated sync exceptions | backend engineer |
| Auth or admin | sign-in failures, provider-change failures, session revoke failures | audit trail, auth route errors | repeated sign-in failure surge, admin mutation error spike | security engineer |
| Cost | service labels, spend by env, log volume, egress | billing export or dashboard views | daily cost jump, unexpected egress, log-growth anomaly | platform engineer plus PM |

## Dashboard Minimum

Every environment should have one dashboard with these sections:

1. Request health
   Cloud Run request count, error ratio, p95 latency, active instances.
2. Database health
   Cloud SQL CPU, storage, connections, backup status.
3. Pooler health
   PgBouncer pool saturation, waits, rejected clients.
4. Realtime health
   sync backlog, poll duration, reconnect volume.
5. Security and admin
   sign-in failures, provider-change failures, key-issuance audit count.
6. Cost
   estimated spend by environment, log ingestion, network egress.

## Alert Baseline

Minimum production alert rules:

- Cloud Run error ratio over threshold for 5 minutes.
- Cloud Run p95 latency above release SLO for 10 minutes.
- Cloud Run instance floor hit while errors rise.
- Cloud SQL CPU above threshold for 10 minutes.
- Cloud SQL storage above 80 percent.
- Cloud SQL connection pressure above safe headroom.
- Backup failure or PITR disabled.
- PgBouncer rejected clients above zero for sustained window.
- Sync backlog watermark lag above expected threshold.
- Reconnect storm above expected baseline.
- Auth failure surge or repeated provider-admin failures.
- Daily cost spike versus rolling baseline.

## Log Rules

- keep structured app logs with request id, actor type, actor id, project id when present
- never log raw session token, API key secret, service-account key secret, or database password
- tie deployment logs to image digest and environment
- export audit and incident evidence before retention windows expire
- separate operator diagnostics from end-user-visible errors

## Notification Routing

- `dev`
  ticket or inbox routing acceptable
- `stage`
  shared engineering channel plus issue tracker
- `prod`
  on-call path with acknowledgement and escalation timers

## Cost Dashboard Rules

- use environment labels on Cloud Run, Cloud SQL, network, and storage resources
- review daily cost by environment and weekly trend by component
- watch log volume and egress first; they drift quietly
- record approved baseline budget in release notes before first production tenant

## Evidence Required Before Phase 7 Close

- screenshot or exported JSON for environment dashboards
- alert policy list with owners and destinations
- sample incident proving logs include request id and actor context
- one cost view proving environment labels surface correctly

## Related Reading

- [Cloud deployment baseline](./cloud-deployment-baseline.md)
- [Environment promotion path](./environment-promotion.md)
- [Deploy validation](./deploy-validation.md)
- [Operations overview](./overview.md)
