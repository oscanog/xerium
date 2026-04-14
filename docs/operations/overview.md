| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, platform engineer | Current | 2026-04-14 | This document |

# Operations Overview

XERIUM is designed so a small team can operate a real-time stack without a full cluster platform. Simplicity does not remove operations; it makes them explicit and measurable.

## Deployment Topology

- Cloud Run serves API and WebSocket traffic
- PgBouncer and Cloud SQL Auth Proxy run alongside app workload in reference deployment
- Cloud SQL for PostgreSQL stores system state and change log
- Cloud Load Balancer terminates HTTPS and applies edge controls
- Cloud Monitoring, Logging, and alerting watch app, database, and cost signals

Phase 7 baseline artifacts:

- [Cloud deployment baseline](./cloud-deployment-baseline.md)
- [Environment promotion path](./environment-promotion.md)
- [Observability baseline](./observability-baseline.md)
- [Database safety and recovery](./database-safety-and-recovery.md)
- [Deploy validation](./deploy-validation.md)
- [Incident runbook](./incident-runbook.md)

## Release Model

- build immutable container images
- deploy new Cloud Run revision
- smoke test health, auth, mutation, and subscription paths
- use gradual traffic shift where risk warrants
- keep clear rollback trigger and owner before release begins

## Backup And Recovery

- enable point-in-time recovery for Cloud SQL
- document restore steps before production launch
- test restore on schedule, not only on incident day
- export critical evidence and audit data to durable storage when required

Detailed current runbooks live in [Database safety and recovery](./database-safety-and-recovery.md) and [Incident runbook](./incident-runbook.md).

## Monitoring Priorities

| Layer | Watch For |
| --- | --- |
| Cloud Run | latency, error rate, concurrency, cold-start pressure |
| PgBouncer | wait time, pool saturation, rejected clients |
| PostgreSQL | CPU, storage growth, slow queries, locks, replication or backup lag |
| Sync engine | poll duration, backlog growth, duplicate send rate, reconnect spikes |
| Edge | 4xx and 5xx shifts, WAF events, TLS failures |
| Cost | unexpected egress, log growth, overprovisioned database tiers |

Current local sync verification harness and measurement rules live in [Sync load plan](./sync-load-plan.md).
Phase 7 observability ownership, dashboard minimums, and alert baseline live in [Observability baseline](./observability-baseline.md).

## Incident Basics

1. Triage blast radius by tenant, region, and affected path.
2. Decide if issue is edge, app, pooler, proxy, database, or sync engine.
3. Stabilize first: rate limit, scale app, shift traffic, or disable noncritical fan-out.
4. Recover service and capture evidence.
5. Review root cause, claim impact, and docs gaps.

## Operational Readiness Gates

- rollback path proven
- restore path tested
- alerting wired to owners
- dashboards exist for app, pooler, database, and sync engine
- deployed smoke command rehearsed with [Deploy validation](./deploy-validation.md)
- security controls from [Security overview](../security/overview.md) applied
- open risks reviewed in [Risk register](./risk-register.md)
