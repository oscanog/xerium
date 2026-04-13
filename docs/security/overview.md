| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Security reviewer, operator, architect | Blueprint | 2026-04-13 | This document |

# Security Overview

XERIUM aims for **government-grade design posture** through explicit network isolation, least privilege, auditable mutations, and evidence-driven operations. This is a control-ready stance, not proof of certification.

## Security Pillars

### Identity And Access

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
- use dependency review and image scanning in delivery pipeline

### Audit And Evidence

- log admin actions, deployment changes, and critical mutations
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

## Status Notes

- `Target-state`: RLS on sensitive data paths
- `Planned`: formal control mapping to external frameworks
- `Planned`: automated evidence collection for key operational controls

## Related Reading

- [Private connectivity](../architecture/private-connectivity.md)
- [Operations overview](../operations/overview.md)
- [Claims matrix](../governance/claims-matrix.md)
