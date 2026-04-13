| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Team lead, architect, product owner | Blueprint | 2026-04-13 | This document |

# Migration From Managed Backends

This guide is for teams moving from Firebase or another proprietary real-time backend to a **single-tenant GCP-native deployment**. Migration is not only a code change; it is also a shift in ownership, observability, and operating model.

## What Changes

| Area | Before | With XERIUM |
| --- | --- | --- |
| Data plane | vendor-managed | customer-controlled PostgreSQL on GCP |
| Realtime path | provider abstraction | explicit WebSocket plus polling sync engine |
| Security boundary | shared service model | single-tenant deployment boundary |
| Cost model | usage-priced service | direct cloud infrastructure spend |
| Operations | mostly vendor-owned | team-owned runtime, database, and rollback path |

## Migration Phases

1. **Discovery**: inventory entities, auth flows, subscriptions, and current latency expectations.
2. **Data model mapping**: translate document or event-centric models into relational schema and change-log strategy.
3. **Auth and access**: define identity provider, session contract, and database enforcement boundaries.
4. **Realtime contract**: map live queries or listeners into explicit subscription keys and reconcile rules.
5. **Cutover rehearsal**: run shadow traffic, data backfill, and rollback drills before switching clients.
6. **Production cutover**: move writes first, then subscriptions, then retire old backend dependencies.

## Comparison Snapshot

| Feature | XERIUM | Firebase | Proprietary Real-Time Backend | Custom Build |
| --- | --- | --- | --- | --- |
| Deployment control | high | low | low | high |
| Data location control | high | medium | medium | high |
| Operational burden | medium | low | low | high |
| TypeScript alignment | high | medium | high | depends |
| Vendor lock-in | lower | higher | higher | lower |
| Speed to first prototype | medium | high | high | low |

## Things Teams Often Underestimate

- relational data modeling and migration order
- explicit auth and authorization design
- pool sizing and query tuning
- cost of audit evidence and operational ownership
- client reconciliation work when optimistic updates are introduced

## Recommended Adoption Strategy

- start with one bounded workflow, not entire platform rewrite
- preserve old system as read-only fallback during cutover
- benchmark real-time paths before announcing new latency claims
- teach team new runbooks before go-live

## Read Next

- [Getting started on GCP](../getting-started-gcp.md)
- [Architecture overview](../architecture/overview.md)
- [Cost model](../product/cost-model.md)
