| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Security reviewer, operator, platform engineer | Current | 2026-04-14 | `infra/terraform/modules/xerium_single_tenant/`, `docs/security/overview.md` |

# IAM And Workload Identity Model

Task 7.2 model locks least-privilege baseline for runtime, delivery, secret access, and break-glass.

## Principals

| Principal | Purpose | Key Rule |
| --- | --- | --- |
| Terraform delivery identity | create or update infra | no runtime secret read after apply unless explicit need |
| Cloud Run runtime service account | run app, proxy, pooler | only runtime roles; no owner/editor |
| Human operator group | review logs, metrics, rollout evidence | read-mostly by default |
| Break-glass admin group | emergency recovery only | time-boxed, auditable, manual approval |

## Runtime Identity

Cloud Run runtime service account gets:

- `roles/cloudsql.client`
- `roles/logging.logWriter`
- `roles/monitoring.metricWriter`
- `roles/vpcaccess.user`
- `roles/secretmanager.secretAccessor` on specific runtime secrets only

Cloud Run runtime service account does **not** get:

- project owner
- editor
- secret admin
- SQL admin
- service account key admin

## CI And Delivery Rules

- CI uses workload identity or short-lived federation, not long-lived JSON keys
- CI can push image, run Terraform plan, and apply only in approved environment scope
- prod apply requires human approval gate
- CI cannot read application data from PostgreSQL
- CI cannot mint long-lived service account keys

## Secret Model

Secrets for baseline:

- database password
- session signing or bootstrap secret for future auth evolution

Rules:

- secrets live in Secret Manager
- runtime reads secret values at execution time
- no secret in container image, Docker build args, or committed `.tfvars`
- secret IAM scoped to specific secret, not whole project when avoidable

## Rotation Rules

- DB password:
  rotate by creating new secret version, update SQL user, redeploy service, verify connectivity, revoke old version.
- session secret:
  rotate with staged session invalidation window and operator announcement.
- break-glass access:
  approve per incident, log actor and reason, remove immediately after incident.
- service account keys:
  do not issue for runtime or CI. Use workload identity.

## Admin Access Rules

- human admin write access goes through reviewed infra workflow
- emergency console edits require incident ticket and post-incident diff capture
- secret access, role grants, and prod deploy approvals must be auditable

## Open Items

- final group names and org-policy bindings depend on tenant org structure
- Cloud Armor and load-balancer service identities still need deployed validation in later Phase 7 work

