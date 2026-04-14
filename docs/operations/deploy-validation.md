| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, release owner, QA | Current | 2026-04-14 | `scripts/deployed-smoke.ts`, `docs/operations/environment-promotion.md`, `docs/operations/database-safety-and-recovery.md` |

# Deploy Validation

This page defines Phase 7 deploy-check prep. It provides the command path and evidence list. It does not prove a real cloud deploy has already passed.

## Deployed Smoke Command

Run against a deployed base URL:

```bash
bun run smoke:deployed -- --base-url https://your-xerium.example.com --cleanup
```

Smoke script checks:

1. `/health` returns `200` with `ok: true`
2. `/app` responds with HTML
3. bootstrap path creates first owner, team, and project
4. authenticated console read works
5. reviewed auth-provider update works
6. API key issuance works
7. service-account issuance works
8. websocket subscription receives a committed task change
9. optional cleanup archives the smoke project

## Deploy Workflow Check

Before traffic:

- confirm image digest matches approved release note
- confirm Terraform plan matches approved env root
- confirm migration plan and unsafe rollback boundary reviewed
- confirm alert destinations and dashboard owners exist

After deploy:

- run smoke command
- confirm logs include deploy request id or revision marker
- confirm dashboard receives new revision traffic
- record image digest, revision id, smoke timestamp, and operator

## Rollback Rehearsal

- identify previous good image digest and Cloud Run revision
- redeploy previous digest without rebuilding
- rerun smoke command
- record rollback timestamp, reason, and evidence

## Restore Rehearsal

- choose restore timestamp and reason
- restore to isolated target
- run migration compatibility check before any cutover decision
- run smoke command or equivalent against restored target
- document data-loss window and operator signoff

## Evidence Bundle

- smoke JSON output
- Terraform plan reference
- deployed revision id and image digest
- migration command log
- rollback proof if used
- restore rehearsal proof if used

## Related Reading

- [Cloud deployment baseline](./cloud-deployment-baseline.md)
- [Environment promotion path](./environment-promotion.md)
- [Observability baseline](./observability-baseline.md)
- [Hardening checklist](../security/hardening-checklist.md)
