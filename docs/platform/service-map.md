| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Platform engineer, operator | Blueprint | 2026-04-13 | This document |

# Service Map

This page lists core services in the XERIUM reference deployment and what each one owns.

## Runtime Services

| Service | Ownership | Role |
| --- | --- | --- |
| Cloud Run app service | Application team | Bun APIs, auth, session handling, WebSocket endpoint |
| PgBouncer sidecar | Platform team | connection pooling and admission control to database |
| Cloud SQL Auth Proxy sidecar | Platform team | authenticated private path to Cloud SQL |
| Sync engine worker | Application or platform team | polling change log and pushing updates |

## Managed GCP Services

| Service | Role | Notes |
| --- | --- | --- |
| Cloud SQL for PostgreSQL | transactional database | per-tenant isolation boundary |
| Cloud Load Balancer | HTTPS edge | certificate and routing policy |
| Cloud Armor | WAF and DDoS controls | production-facing protection |
| Secret Manager | secret storage | database creds, signing keys, config |
| Cloud Storage | exports and backup artifacts | adjunct to database native backups |
| Cloud Monitoring / Logging | telemetry | metrics, dashboards, alerts, traces where available |

## Environment Model

- `dev`: low-cost, low-concurrency, fastest iteration
- `prod`: customer-facing, monitored, backup-enabled
- `enterprise`: stricter retention, more alerting, stronger change control

## Tenant Model

XERIUM defaults to **one isolated deployment stack per tenant boundary**. That means:

- dedicated Cloud Run service and config set
- dedicated database instance or clearly isolated database boundary
- per-tenant secrets and access policy
- independent cost tracking and operational review

## Escalation Rule

If a team wants shared multitenant control planes, that is a separate architecture decision and must not be implied by these docs.

