# XERIUM Terraform Baseline

This directory holds Phase 7 single-tenant deployment baseline for Google Cloud.

## Layout

- `modules/xerium_single_tenant/`
  Shared runtime, network, database, secret, and Cloud Run baseline.
- `environments/dev/`
  Lowest-cost validation environment. First stop for new image digest.
- `environments/stage/`
  Pre-production environment. Same topology shape, tighter rollout checks.
- `environments/prod/`
  Production environment. Higher HA settings and stronger deletion guards.

## Promotion Path

1. Build one immutable image digest.
2. Apply to `dev`.
3. Run migration and smoke checks.
4. Promote same image digest to `stage`.
5. Run auth, admin, realtime, and rollback smoke checks.
6. Promote same image digest to `prod`.

Do not rebuild different image per environment.

## Remote State Rule

Use secured remote Terraform state before first shared use. State contains generated secret values and infra metadata. Do not commit state files.

## Lock Files

Commit `.terraform.lock.hcl` in each environment root. They pin provider versions reviewed for this repo baseline.

## Local Verification

Current local verification completed on 2026-04-14:

1. `terraform fmt -recursive infra/terraform`
2. `terraform -chdir=infra/terraform/environments/dev init -backend=false`
3. `terraform -chdir=infra/terraform/environments/stage init -backend=false`
4. `terraform -chdir=infra/terraform/environments/prod init -backend=false`
5. `terraform -chdir=infra/terraform/environments/dev validate`
6. `terraform -chdir=infra/terraform/environments/stage validate`
7. `terraform -chdir=infra/terraform/environments/prod validate`

This is syntax and module validation only. It is not proof of `plan` or `apply` success in a real GCP project.

## Rollback Boundary

- Runtime rollback: previous Cloud Run revision or previous approved image digest.
- Config rollback: previous Terraform plan output.
- Database rollback: forward-fix by default. Use PITR restore only for data-loss or destructive-schema incident.
