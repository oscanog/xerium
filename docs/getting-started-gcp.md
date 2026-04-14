| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, operator | Current | 2026-04-14 | `infra/terraform/`, `docs/operations/cloud-deployment-baseline.md` |

# Getting Started on GCP

This guide shows fastest path to stand up XERIUM as a **single-tenant reference deployment on Google Cloud**. It is written for teams building first tenant, not for a shared SaaS control plane.

## What This Guide Delivers

- `Current`: clear deployment path, environment layout, Terraform baseline, and deploy-smoke prep path
- `Planned`: CI-driven deploy validation automation and managed environment smoke evidence collection
- `Target-state`: repeatable tenant creation with measured latency, cost, and security baselines

## Reference Deployment Shape

The recommended first deployment uses:

- Cloud Run for Bun plus Hono API and WebSocket ingress
- PgBouncer as mandatory connection pooler
- Cloud SQL for PostgreSQL as primary data store
- Cloud SQL Auth Proxy for private database access from Cloud Run
- VPC private connectivity for database isolation
- Secret Manager for database credentials, JWT keys, and signing material
- Cloud Load Balancer for HTTPS entry and edge policy

## Prerequisites

- Google Cloud project with billing enabled
- Terraform or equivalent IaC workflow
- Bun, Docker, and PostgreSQL client tools for local work
- DNS name for production endpoint
- Team agreement on tenant boundary, region, and recovery objectives

## Fastest Path

1. Create project, VPC, subnets, firewall policy, and private service connectivity.
2. Provision Cloud SQL for PostgreSQL with private IP and point-in-time recovery enabled.
3. Configure Cloud Run service with Hono-based Bun container and sidecars for PgBouncer and Cloud SQL Auth Proxy.
4. Store secrets in Secret Manager and bind least-privilege service accounts.
5. Attach load balancer, HTTPS certificate, Cloud Armor policy, and observability sinks.
6. Run schema migration, seed baseline data, and verify health, auth, and real-time paths.

Current repo baseline for this path:

- `Dockerfile`
- `infra/terraform/modules/xerium_single_tenant/`
- `infra/terraform/environments/dev/`
- `infra/terraform/environments/stage/`
- `infra/terraform/environments/prod/`
- [Cloud deployment baseline](./operations/cloud-deployment-baseline.md)
- [Environment promotion path](./operations/environment-promotion.md)
- [Observability baseline](./operations/observability-baseline.md)
- [Deploy validation](./operations/deploy-validation.md)
- [IAM and workload identity](./security/iam-workload-identity.md)
- [Hardening checklist](./security/hardening-checklist.md)
- [Database safety and recovery](./operations/database-safety-and-recovery.md)

## Environment Checklist

| Area | Minimum Decision |
| --- | --- |
| Region | Keep app and database in same region |
| Tenant boundary | One database instance and one deployment stack per tenant |
| Database sizing | Start small, then grow by measured connection pressure and storage growth |
| Secrets | Never place credentials in build args or container images |
| Networking | Database private only; no public IP |
| Observability | Enable logs, metrics, error reporting, and cost labels before launch |

## Verification Gates

Before calling a deployment usable, confirm:

- HTTPS requests succeed through load balancer
- WebSocket clients can connect and reconnect
- App reaches PostgreSQL through PgBouncer, not direct unpooled connections
- Change log writes occur in same transaction as primary mutations
- Sync engine can detect and broadcast new changes
- Backup retention and restore workflow are documented and tested

## After First Deploy

- Read [Architecture overview](./architecture/overview.md) for system boundaries
- Read [Security overview](./security/overview.md) before exposing production traffic
- Read [IAM and workload identity](./security/iam-workload-identity.md) before granting deploy access
- Read [Developer guide](./developer/guide.md) for local workflow and shared types
- Read [Operations overview](./operations/overview.md) for rollback, monitoring, and incident posture
- Read [Database safety and recovery](./operations/database-safety-and-recovery.md) before production migration

## Known Gaps

- `Planned`: benchmark kit for latency and pool efficiency
- `Planned`: staged cutover guide for migrations from existing managed backends
