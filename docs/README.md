| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Blueprint | 2026-04-14 | This document |

# XERIUM Documentation

XERIUM is documented here as a **Google Cloud-native, single-tenant, government-grade reference architecture** for real-time application platforms. This docs set is **blueprint-first**: it explains target system shape, implementation intent, operating model, and adoption path without pretending every capability is already shipped.

## Truth Labels

- `Current`: backed by implemented artifacts or verified runtime behavior.
- `Planned`: intended for near-term delivery, not yet proven in production.
- `Target-state`: design goal for full reference architecture.

## Start Here

- Evaluating fit: [Product overview](./product/overview.md), [FAQ](./product/faq.md), [Cost model](./product/cost-model.md)
- Building stack: [Getting started on GCP](./getting-started-gcp.md), [Architecture overview](./architecture/overview.md), [Developer guide](./developer/guide.md), [SDK and CLI examples](./developer/sdk-cli-examples.md), [Troubleshooting](./developer/troubleshooting.md)
- Core model: [Data model](./architecture/data-model.md), [Event taxonomy](./architecture/event-taxonomy.md), [Runtime function engine](./architecture/runtime-function-engine.md), [Subscription protocol](./architecture/subscription-protocol.md), [Auth and access model](./architecture/auth-access-model.md), [Transaction contract](./architecture/transaction-contract.md), [Phase 1 validation](./architecture/phase1-validation.md), [Migration strategy](./developer/migrations.md)
- Operating stack: [Security overview](./security/overview.md), [IAM and workload identity](./security/iam-workload-identity.md), [Hardening checklist](./security/hardening-checklist.md), [Operations overview](./operations/overview.md), [Cloud deployment baseline](./operations/cloud-deployment-baseline.md), [Environment promotion path](./operations/environment-promotion.md), [Observability baseline](./operations/observability-baseline.md), [Deploy validation](./operations/deploy-validation.md), [Database safety and recovery](./operations/database-safety-and-recovery.md), [Incident runbook](./operations/incident-runbook.md), [Sync load plan](./operations/sync-load-plan.md), [Risk register](./operations/risk-register.md)
- Adopting from existing platforms: [Migration guide](./migration/from-managed-backends.md)
- Managing delivery: [Master phase tracker](./governance/phase-tracker.md)
- Maintaining docs quality: [Style guide](./governance/style-guide.md), [Claims matrix](./governance/claims-matrix.md), [Ownership and templates](./governance/ownership-and-templates.md)

## Information Architecture

| Section | Purpose | Primary Reader |
| --- | --- | --- |
| `product/` | Positioning, principles, FAQs, commercial framing | Evaluator, product lead |
| `architecture/` | System design, sync model, change-log model | Staff engineer, architect |
| `platform/` | Service inventory and environment layout | Platform engineer |
| `security/` | Security posture, IAM, secret, and hardening controls | Security reviewer, operator |
| `operations/` | Deployment, promotion, rollback, recovery, monitoring, risk | SRE, operator |
| `developer/` | Local dev, SDK and CLI examples, TypeScript boundaries, troubleshooting | Application engineer |
| `migration/` | Adoption path from managed backends | Team lead, migration owner |
| `governance/` | Glossary, claims policy, docs process | Docs owner, reviewer |
| `assets/` | Future diagrams and shared media | All |

## Suggested Reading Order

1. Read [Product overview](./product/overview.md) for platform story and intended users.
2. Read [Architecture overview](./architecture/overview.md) for data flow and system boundaries.
3. Read [Security overview](./security/overview.md), [IAM and workload identity](./security/iam-workload-identity.md), [Hardening checklist](./security/hardening-checklist.md), and [Operations overview](./operations/overview.md) for production posture.
4. Read [Getting started on GCP](./getting-started-gcp.md), [Developer guide](./developer/guide.md), and [SDK and CLI examples](./developer/sdk-cli-examples.md) for build path.
5. Read [Migration guide](./migration/from-managed-backends.md) if moving from Firebase or another proprietary real-time backend.

## Canonical Vocabulary

Use these terms consistently across all docs:

- `single-tenant`: one isolated deployment stack per customer or workload boundary
- `GCP-native`: built primarily from managed Google Cloud services
- `government-grade`: control-ready posture for high-assurance workloads; not a certification claim
- `change log`: append-oriented record of committed mutations
- `sync engine`: polling and fan-out subsystem that turns committed changes into client updates
- `polling`: controlled database reads for change detection; chosen over database event-notify path
- `private connectivity`: traffic path that keeps the database off the public internet
- `reference architecture`: recommended implementation pattern, not hidden platform magic

## Documentation Rules

- Every performance, cost, and compliance claim must match [Claims matrix](./governance/claims-matrix.md).
- Product pages may link to target-state capabilities, but must label them clearly.
- Architecture, operations, and developer pages must exist before product docs call a capability feature-complete.
- Comparison content stays mostly inside [Migration guide](./migration/from-managed-backends.md) and [Cost model](./product/cost-model.md).
