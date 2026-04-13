| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Blueprint | 2026-04-13 | This document |

# Product Overview

XERIUM is a **Google Cloud-native, single-tenant reference architecture** for teams that want real-time application behavior without surrendering data location, cost control, or operational visibility. It combines managed GCP services with explicit platform choices so teams can build fast and still own the stack.

## Positioning

XERIUM is designed for teams that want:

- real-time sync with TypeScript-first application development
- standard PostgreSQL instead of hidden data planes
- private connectivity and auditable controls by default
- predictable infrastructure costs instead of opaque usage pricing
- deployment patterns that stay simple enough for small teams to operate

## Why It Exists

Many teams outgrow consumer-oriented backend tooling before they are ready for a full Kubernetes platform. XERIUM fills that gap with a reference architecture that keeps:

- infrastructure in customer-controlled GCP projects
- data in standard PostgreSQL
- scaling centered on Cloud Run and measured database pressure
- security posture aligned to high-assurance environments

## Capability Snapshot

| Capability | Label | Notes |
| --- | --- | --- |
| TypeScript API runtime on Bun and Hono | `Target-state` | Core runtime direction for application services |
| Real-time sync over WebSocket | `Target-state` | Driven by change-log polling and fan-out |
| Optimistic updates | `Planned` | Needs conflict policy and client SDK contract |
| Shared validation with Zod and OpenAPI output | `Planned` | Intended for API boundary, runtime checks, and reference docs |
| Row-level security | `Target-state` | Access control enforced in PostgreSQL where appropriate |
| Audit-ready mutation history | `Target-state` | Change log records who, what, and when |
| Offline support | `Planned` | Not part of initial delivered baseline |

## Best-Fit Teams

### Government And Public Sector

- permit tracking and case workflows
- inter-department record sharing with auditable status changes
- sovereignty-sensitive apps with private networking requirements

### Enterprise Teams

- collaborative internal tools with real-time state
- operational dashboards and live inventory systems
- custom line-of-business apps needing strong access boundaries

### Cost-Conscious Startups

- MVP backends that need room to grow without platform lock-in
- teams willing to own cloud account and deployment basics
- products where predictable cost matters more than zero-ops abstractions

## What Makes It Different

- **Single-tenant by design**: each deployment boundary is explicit and isolated
- **No hidden data plane**: application, pooler, and database behavior remain inspectable
- **Managed where it helps**: Cloud Run, Cloud SQL, Secret Manager, and Cloud Armor reduce undifferentiated ops work
- **Blueprint-first**: docs explain how system works and where target-state still needs implementation

## Read Next

- [XERIUM Principles](./principles.md)
- [Product FAQ](./faq.md)
- [Cost model](./cost-model.md)
- [Architecture overview](../architecture/overview.md)
