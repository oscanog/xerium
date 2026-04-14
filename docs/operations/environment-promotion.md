| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, release owner, project manager | Current | 2026-04-14 | `infra/terraform/`, `docs/operations/cloud-deployment-baseline.md` |

# Environment Promotion Path

This is approved Task 7.1 promotion flow. Same artifact moves forward. Environment-specific drift stays in Terraform vars, not app code.

## Promotion Rules

- one image digest for all environments
- no manual console edits between `dev`, `stage`, `prod`
- migrations run once per environment after deploy plan review
- smoke path must pass before next promotion

## Promotion Sequence

1. Build image and push immutable digest.
2. `terraform plan` for `dev`.
3. `terraform apply` for `dev`.
4. Run migration.
5. Run smoke checks:
   - `/health`
   - bootstrap or dev sign-in
   - project console read
   - task create
   - websocket subscribe and live update
6. Repeat for `stage`.
7. Repeat for `prod`.

## Rollback Rules

- Runtime rollback:
  point service back to previous approved image digest or previous Cloud Run revision.
- Config rollback:
  apply previous reviewed Terraform commit.
- Schema rollback:
  do not auto-revert destructive schema. Use forward-fix unless incident crosses restore threshold.
- Restore threshold:
  use PITR restore for data-loss, corrupt-migration, or unrecoverable operator action.

## Promotion Evidence

PM should capture:

- image digest promoted
- Terraform plan summary
- migration record
- smoke result per environment
- rollback target per environment

