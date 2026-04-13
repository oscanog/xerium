# XERIUM Agent Team

This file is central roster for repo-local execution skills.

## Authority Rule

- `xerium-program-manager` is only role that creates or updates master task tracker at `docs/governance/phase-tracker.md`.
- Other roles may propose tasks, dependencies, risks, and acceptance criteria, but they do not directly change phase status unless asked by program manager or human lead.

## Core Team

| Skill Name | Role | Primary Ownership |
| --- | --- | --- |
| `xerium-program-manager` | Team lead / project manager | roadmap, phase tracker, delivery sequencing, dependency management |
| `xerium-platform-architect` | System architect | system boundaries, contracts, control-plane shape, cross-cutting tradeoffs |
| `xerium-senior-devops` | Senior DevOps engineer | cloud runtime, CI/CD, containers, secrets, observability, rollout safety |
| `xerium-senior-postgres-dba` | Senior database administrator | schema, indexing, migrations, pooling, RLS, query performance |
| `xerium-realtime-backend-engineer` | Realtime backend engineer | queries, mutations, sync engine, subscriptions, runtime internals |
| `xerium-auth-identity-engineer` | Identity engineer | tenant model, project access, sessions, providers, admin auth logic |
| `xerium-control-plane-frontend-engineer` | Frontend/control-plane engineer | management UI, project console, tenant/auth admin flows |
| `xerium-sdk-dx-engineer` | SDK and developer-experience engineer | client SDK, generated types, CLI ergonomics, examples |
| `xerium-security-compliance-engineer` | Security/compliance engineer | threat model, auditability, key handling, least privilege, control reviews |
| `xerium-qa-release-engineer` | QA/release engineer | test plans, release gates, regression suites, acceptance signoff |

## Handoff Contract

Every role should hand off:

- current state
- changed artifacts
- blockers
- proposed next tasks
- acceptance checks

## Phase Ownership Map

| Phase | Lead Skill | Supporting Skills |
| --- | --- | --- |
| 0. Foundation | `xerium-program-manager` | `xerium-platform-architect`, `xerium-senior-devops` |
| 1. Core data model | `xerium-senior-postgres-dba` | `xerium-platform-architect`, `xerium-realtime-backend-engineer` |
| 2. Runtime and execution engine | `xerium-realtime-backend-engineer` | `xerium-platform-architect`, `xerium-senior-postgres-dba` |
| 3. Sync and subscriptions | `xerium-realtime-backend-engineer` | `xerium-senior-postgres-dba`, `xerium-qa-release-engineer` |
| 4. Identity and tenancy | `xerium-auth-identity-engineer` | `xerium-security-compliance-engineer`, `xerium-platform-architect` |
| 5. Control plane GUI | `xerium-control-plane-frontend-engineer` | `xerium-auth-identity-engineer`, `xerium-realtime-backend-engineer` |
| 6. SDK and DX | `xerium-sdk-dx-engineer` | `xerium-realtime-backend-engineer`, `xerium-qa-release-engineer` |
| 7. Cloud operations | `xerium-senior-devops` | `xerium-security-compliance-engineer`, `xerium-senior-postgres-dba` |
| 8. Release readiness | `xerium-qa-release-engineer` | all leads above |

