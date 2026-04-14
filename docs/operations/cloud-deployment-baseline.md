| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, platform engineer, project manager | Current | 2026-04-14 | `infra/terraform/`, `Dockerfile`, `docs/getting-started-gcp.md` |

# Cloud Deployment Baseline

Task 7.1 baseline now exists in repo. Goal: one repeatable single-tenant cloud shape for `dev`, `stage`, `prod` without changing runtime contract from Phases 1-6.

## Artifacts

- `Dockerfile`
  Bun app image for Cloud Run.
- `infra/terraform/modules/xerium_single_tenant/`
  Shared module for network, private service access, VPC connector, secrets, Cloud SQL, service account, and Cloud Run service.
- `infra/terraform/environments/dev/`
- `infra/terraform/environments/stage/`
- `infra/terraform/environments/prod/`
- `infra/terraform/README.md`

## Baseline Topology

1. Cloud Run hosts three containers in one service instance:
   - XERIUM app container
   - PgBouncer sidecar
   - Cloud SQL Auth Proxy sidecar
2. App talks to PgBouncer on `127.0.0.1:6432`.
3. PgBouncer talks to Cloud SQL Auth Proxy on `127.0.0.1:5432`.
4. Cloud SQL Auth Proxy connects to Cloud SQL over private IP.
5. Cloud Run egress goes through VPC Access connector with private-ranges-only egress.

## Env Mapping

Local inputs map to cloud runtime like this:

| Local Input | Cloud Baseline |
| --- | --- |
| `POSTGRES_HOST=127.0.0.1` | `127.0.0.1` inside Cloud Run instance |
| `POSTGRES_PORT=15432` local direct DB | `6432` inside Cloud Run via PgBouncer |
| `POSTGRES_PASSWORD` in `.env` | Secret Manager secret, mounted as env at runtime |
| `docker-compose.yml` PostgreSQL + PgBouncer | Cloud SQL + PgBouncer + Cloud SQL Auth Proxy sidecars |
| `bun run start` | Cloud Run app container command |

## Environment Promotion Path

- `dev`
  Lowest-cost proving ground. First apply for new image digest.
- `stage`
  Same module, stronger scale floor, same auth and realtime smoke path.
- `prod`
  Same image digest as stage. Higher floor, higher disk, stronger deletion protection.

Promotion rule:

1. Build one immutable image digest.
2. Apply Terraform to `dev` with that digest.
3. Run migration and smoke path.
4. Promote same digest to `stage`.
5. Run auth, admin, mutation, and websocket smoke path.
6. Promote same digest to `prod`.

No rebuild between environments.

## Rollback Boundary

- Safe rollback target: previous approved image digest and previous Cloud Run revision.
- Safe config rollback target: previous reviewed Terraform plan.
- Unsafe rollback zone: destructive schema reversal after writes hit new schema.
- Database rollback default: forward fix.
- Database restore path: PITR restore only for data loss, destructive schema, or irrecoverable corruption.

## Known Open Items

- HTTPS load balancer, Cloud Armor, and DNS attachment still need deploy verification in Phase 7 closeout.
- Observability baseline and hardening checklist now exist, but live alert routing and signoff are still open.
- Deployed smoke command now exists, but deployed smoke evidence is still open.
