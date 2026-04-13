| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Architect, operator, security reviewer | Blueprint | 2026-04-13 | This document |

# Private Connectivity

XERIUM keeps PostgreSQL off the public internet. Database access flows through GCP private networking and authenticated service-to-service paths.

## Reference Pattern

- Cloud SQL uses private IP only.
- Cloud Run reaches database through Cloud SQL Auth Proxy.
- PgBouncer accepts connections only from colocated application components or tightly scoped internal peers.
- Secrets come from Secret Manager, not container images or plaintext env files.

## Why This Matters

- reduces accidental public exposure
- simplifies review of allowed network paths
- supports high-assurance workloads with stricter ingress expectations
- narrows blast radius of credential leaks

## Allowed Paths

| Source | Destination | Control |
| --- | --- | --- |
| Public client | Load balancer / Cloud Run | HTTPS, TLS, Cloud Armor |
| Cloud Run app container | PgBouncer sidecar | Local or internal-only |
| PgBouncer | Cloud SQL Auth Proxy | Local or internal-only |
| Auth Proxy | Cloud SQL private IP | IAM-authenticated private path |
| Operators | Admin surfaces | IAM, logging, least privilege |

## Rules

- no public database IP
- no direct client-to-database path
- no long-lived shared credentials in source control
- no bypass path around PgBouncer for standard application traffic

## Planned Hardening

- tighter egress policy from Cloud Run where platform constraints allow
- tenant-specific admin bastion patterns for forensic workflows
- automated network policy drift checks

