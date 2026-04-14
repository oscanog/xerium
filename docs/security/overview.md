| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Security reviewer, operator, architect | Current | 2026-04-14 | This document |

# Security Overview

XERIUM aims for **government-grade design posture** through explicit network isolation, least privilege, auditable mutations, and evidence-driven operations. This is a control-ready stance, not proof of certification.

## Security Pillars

### Identity And Access

- bearer session auth for current protected API surface
- team and project roles enforced in runtime before admin mutations
- API-key and service-account secrets stored as hashes, not raw values
- service accounts scoped per workload
- secrets stored in Secret Manager
- application auth separated from infrastructure auth
- database roles aligned to least privilege and migration boundaries

### Network Security

- Cloud SQL private IP only
- Cloud Armor at public edge
- no public path to database
- restricted internal flows between app, pooler, and proxy

### Data Security

- encryption in transit and at rest through managed services
- PostgreSQL row-level security where it meaningfully enforces tenant or role boundaries
- append-oriented change log for mutation traceability
- backup retention and restore testing as part of production readiness

### Application Security

- validate all API inputs at boundary
- prefer explicit authorization checks plus database enforcement
- keep mutation side effects bounded and observable
- require explicit review evidence for auth-provider changes
- use dependency review and image scanning in delivery pipeline

### Audit And Evidence

- log admin actions, deployment changes, and critical mutations
- auth sign-in, session revoke, membership changes, provider changes, and key issuance now write audit records
- tie product claims to evidence links and review dates
- preserve enough metadata for incident investigation and access review

## Shared Responsibility

| Area | XERIUM Reference Guidance | Tenant Team Responsibility |
| --- | --- | --- |
| Runtime design | documented control pattern | implement and maintain it |
| IAM model | least-privilege guidance | assign and review principals |
| Data retention | default recommendations | confirm legal and policy fit |
| Incident response | baseline runbook expectations | execute and improve runbooks |

## Production Hardening Checklist

- private database IP enabled
- PgBouncer enforced for app traffic
- Cloud Armor policy attached to public edge
- TLS certificates managed and rotated
- secrets sourced from Secret Manager only
- backup retention configured and restore tested
- admin actions logged and reviewed
- dependency and image review in delivery path
- documented break-glass process for emergencies

Detailed checklist and signoff table live in [Hardening checklist](./hardening-checklist.md).

## Status Notes

- `Current`: hashed bearer-session auth for protected admin and project routes
- `Current`: explicit role checks for membership admin, auth-provider admin, and key issuance
- `Current`: reviewed auth-provider mutation contract with `reviewed` plus `policyNote`
- `Target-state`: RLS on sensitive data paths
- `Planned`: API-key and service-account request auth
- `Planned`: formal control mapping to external frameworks
- `Planned`: automated evidence collection for key operational controls

## Related Reading

- [Private connectivity](../architecture/private-connectivity.md)
- [Auth and access model](../architecture/auth-access-model.md)
- [IAM and workload identity](./iam-workload-identity.md)
- [Hardening checklist](./hardening-checklist.md)
- [Operations overview](../operations/overview.md)
- [Claims matrix](../governance/claims-matrix.md)
