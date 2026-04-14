| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Security reviewer, operator, platform engineer | Current | 2026-04-14 | `docs/security/overview.md`, `docs/security/iam-workload-identity.md`, `docs/operations/database-safety-and-recovery.md` |

# Hardening Checklist

This checklist is the Phase 7 security closeout gate. Checklist exists now. Signoff remains open until each environment records evidence.

## Network

- [ ] database uses private IP only
- [ ] Cloud Run ingress restricted to approved load-balancer path
- [ ] edge policy includes WAF and DDoS controls
- [ ] no direct operator workflow requires public database exposure
- [ ] private-service connectivity and connector CIDRs are documented

## Identity And Access

- [ ] runtime service account has only required Cloud SQL, logging, monitoring, VPC, and secret access
- [ ] CI deploy identity is separate from runtime identity
- [ ] break-glass access is named, time-bounded, and audited
- [ ] project or tenant admin actions map to reviewed human owners
- [ ] IAM review cadence is documented

## Secret Handling

- [ ] database password, session secret, and signing material come only from Secret Manager
- [ ] no secret appears in image layer, Docker build arg, or committed file
- [ ] secret rotation owner and rotation steps are written
- [ ] rotated secrets trigger redeploy of dependent workloads
- [ ] raw API key and service-account key material is shown once, then stored only as hash

## Runtime

- [ ] health, auth, admin, and realtime routes log request ids
- [ ] app logs exclude raw credentials and token values
- [ ] dependency review and image scanning exist in delivery path
- [ ] rollback trigger and owner are named before each production deploy
- [ ] smoke path validates auth, admin, and realtime after deploy

## Database

- [ ] PgBouncer is mandatory for app traffic
- [ ] direct database access reserved for migrations and operator break-glass only
- [ ] PITR enabled with approved retention
- [ ] backup restore tested on schedule
- [ ] migration runbook documents unsafe rollback boundary

## Evidence And Signoff

Required reviewers:

- `xerium-senior-devops`
- `xerium-security-compliance-engineer`
- `xerium-senior-postgres-dba`
- human team lead or release owner

Required evidence bundle:

- applied IAM diff or screenshots
- secret inventory and last-rotation dates
- dashboard and alert export
- restore rehearsal evidence
- deployed smoke result

Signoff template:

| Environment | Reviewed By | Date | Evidence Links | Result |
| --- | --- | --- | --- | --- |
| `dev` | pending | pending | pending | open |
| `stage` | pending | pending | pending | open |
| `prod` | pending | pending | pending | open |

## Related Reading

- [Security overview](./overview.md)
- [IAM and workload identity](./iam-workload-identity.md)
- [Database safety and recovery](../operations/database-safety-and-recovery.md)
- [Deploy validation](../operations/deploy-validation.md)
