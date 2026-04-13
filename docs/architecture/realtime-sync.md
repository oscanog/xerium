| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect | Blueprint | 2026-04-13 | This document |

# Real-Time Sync Model

XERIUM treats real-time delivery as **derived state from committed database mutations**. Clients do not subscribe to speculative writes. They subscribe to streams produced after transaction commit and change-log capture.

## Design Goals

- sub-second perceived sync under normal regional conditions
- no dependence on fragile database event-notify throughput
- deterministic recovery after reconnect
- compatibility with optimistic client updates

## Flow

```mermaid
flowchart TD
    M["Mutation Request"] --> T["DB Transaction"]
    T --> R["Primary Row Update"]
    T --> C["Change Log Insert"]
    C --> P["Sync Poller Reads New Changes"]
    P --> F["Fan-out To Matching Subscriptions"]
    F --> K["Client ACK / State Reconcile"]
```

## Subscription Lifecycle

1. Client opens WebSocket and authenticates session.
2. Client registers one or more query or entity subscriptions.
3. Server maps subscription keys to in-memory fan-out groups.
4. Mutation commits data row and change-log row in same transaction.
5. Sync engine polls for committed changes above last processed watermark.
6. Matching clients receive invalidation or payload update.
7. Client reconciles optimistic state with canonical result.

## Why Polling

Polling is chosen because:

- sustained mutation rates are easier to tune with indexed reads and batch windows
- backpressure stays explicit in application layer
- replay from last watermark is simpler after restart
- database event-notify mechanisms can become chokepoints under heavy fan-out patterns

## Latency Guidance

`Target-state`: sub-100 ms end-to-end in same-region conditions for modest payloads and healthy indexes.

This is **not yet a benchmark claim**. Any published number must include:

- cloud region
- polling interval
- subscription fan-out count
- payload size
- client network conditions

## Failure Modes

| Failure | Expected Behavior |
| --- | --- |
| Poller restart | Resume from persisted watermark |
| Slow fan-out | Queue growth visible in metrics and backpressure alerts |
| Duplicate delivery | Client reconcile logic must be idempotent |
| Missed reconnect window | Client performs state refresh, then resubscribes |
| Database lag | API may degrade gracefully before sync path fully fails |

## Data Consistency Model

- database commit is source of truth
- change log is canonical sync feed
- clients may show optimistic state briefly
- reconciliation must prefer committed server result over local guess

