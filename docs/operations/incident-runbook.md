| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, on-call engineer, project manager | Current | 2026-04-14 | `docs/operations/cloud-deployment-baseline.md`, `docs/operations/database-safety-and-recovery.md`, `docs/security/iam-workload-identity.md` |

# Incident Runbook

Phase 7 runbook covers first-response paths needed before Phase 8 release close.

## Deploy Regression

1. Stop promotion.
2. Shift back to previous approved revision or image digest.
3. Re-run health, auth, task mutation, and websocket smoke checks.
4. Capture failed digest, config diff, and rollback timestamp.

## Database Or Migration Incident

1. Freeze write traffic.
2. Classify: forward-fix or PITR restore.
3. If forward-fix, patch schema or app and validate on non-prod path first.
4. If PITR, follow restore threshold and restore summary from [Database safety and recovery](./database-safety-and-recovery.md).
5. Document exact loss window and recovery timestamp.

## Secret Exposure Or IAM Mistake

1. Remove or disable exposed principal.
2. Rotate affected secret.
3. Redeploy workloads that consume rotated secret.
4. Review audit logs and approval history.
5. Confirm break-glass access removed after incident.

## Pool Exhaustion Or DB Saturation

1. Check PgBouncer wait time and rejected clients.
2. Check Cloud SQL connection count and slow queries.
3. Lower app pressure, then resize only if evidence supports it.
4. Keep direct DB headroom for operator and migration sessions.

