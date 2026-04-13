| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Blueprint | 2026-04-14 | This document |

# Architecture Overview

XERIUM uses a **single-tenant, GCP-native reference architecture** centered on Bun, Cloud Run, PgBouncer, and PostgreSQL. Design goal is real-time behavior with explicit data ownership, private connectivity, and operational simplicity.

## Core Data Flow

1. Client connects over HTTPS through Cloud Load Balancer or over WebSocket to Cloud Run.
2. Bun runtime with Hono executes registered TypeScript queries, mutations, internal actions, and subscription/session logic.
3. PgBouncer multiplexes app-side connection demand into safe database concurrency.
4. Cloud SQL for PostgreSQL stores transactional state.
5. Change log records committed mutations inside same transaction boundary.
6. Sync engine polls change log and broadcasts updates to subscribed clients.

## System Context

```mermaid
flowchart LR
    U["Client App"] --> LB["Cloud Load Balancer"]
    U --> WS["Cloud Run WebSocket Entry"]
    LB --> CR["Cloud Run Service<br/>Bun API"]
    WS --> CR
    CR --> PB["PgBouncer"]
    PB --> AP["Cloud SQL Auth Proxy"]
    AP --> DB["Cloud SQL PostgreSQL"]
    DB --> CL["Change Log"]
    CL --> SE["Sync Engine Poller"]
    SE --> WSF["WebSocket Fan-out"]
    WSF --> U
```

## Component Roles

| Component | Role | Notes |
| --- | --- | --- |
| Cloud Load Balancer | HTTPS ingress, TLS termination, edge policy | Pairs with Cloud Armor for edge protection |
| Cloud Run | Stateless API and WebSocket workload | Scales by traffic and concurrency |
| Bun runtime with Hono | TypeScript execution environment | Target runtime for APIs and realtime logic |
| PgBouncer | Connection pooler | Mandatory for Cloud SQL connection efficiency |
| Cloud SQL Auth Proxy | Private authenticated DB path | Keeps credentials and network path controlled |
| Cloud SQL for PostgreSQL | System of record | ACID transactions, RLS, backup support |
| Change log | Mutation journal | Supports sync, audit, replay, and diagnostics |
| Sync engine | Poll-and-broadcast worker | Converts committed changes into client notifications |

## Request Sequence

```mermaid
sequenceDiagram
    participant C as Client
    participant LB as Load Balancer
    participant A as Cloud Run / Bun
    participant P as PgBouncer
    participant D as PostgreSQL
    participant S as Sync Engine

    C->>LB: HTTPS request or WS connect
    LB->>A: Forward request
    A->>P: Query through pooled connection
    P->>D: Transaction
    A->>D: Commit business row + change-log row
    D-->>A: Commit success
    S->>D: Poll committed changes
    S-->>C: Broadcast subscribed update
```

## Scaling Assumptions

- Cloud Run handles horizontal API scale.
- PgBouncer protects Cloud SQL from unbounded app connection spikes.
- Polling interval, change-log indexing, and fan-out strategy determine real-time ceiling.
- Database remains authoritative; sync fan-out is derivative behavior, not source of truth.

## Key Decisions

| Decision | Why |
| --- | --- |
| Polling over database notify path | More predictable scaling under sustained mutation volume |
| PgBouncer mandatory | Cloud SQL connection budgets are limited; pooling is not optional |
| Cloud SQL over heavier database products | Standard PostgreSQL, simpler ops, lower single-tenant cost |
| Private connectivity | Removes direct public exposure from database path |
| Change log as first-class subsystem | Enables sync, audit trail, replay, and operational debugging |

## Non-Goals For First Reference Version

- generic multitenant control plane
- built-in offline-first sync engine
- multi-region active-active database topology
- opaque framework magic that hides operational behavior

## Read Next

- [Real-time sync model](./realtime-sync.md)
- [Subscription protocol](./subscription-protocol.md)
- [Auth and access model](./auth-access-model.md)
- [Change-log model](./change-log.md)
- [Data model](./data-model.md)
- [Event taxonomy](./event-taxonomy.md)
- [Runtime function engine](./runtime-function-engine.md)
- [Transaction contract](./transaction-contract.md)
- [Phase 1 validation](./phase1-validation.md)
- [Private connectivity](./private-connectivity.md)
- [Service map](../platform/service-map.md)
