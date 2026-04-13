| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, QA, platform engineer | Current | 2026-04-14 | `scripts/phase3-sync-load.ts` |

# Sync Load Plan

Phase 3 adds local load harness for sync correctness. Goal is not public benchmark claim. Goal is repeatable evidence that polling, replay, and live fan-out stay ordered under burst traffic.

## Current Harness

Run:

```bash
bun run sync:load
```

Default local scenario:

- `3` WebSocket clients
- `15` task mutations
- `3` concurrent HTTP writers

Scale with env vars:

```bash
SYNC_LOAD_CLIENTS=10 SYNC_LOAD_TASKS=100 SYNC_LOAD_CONCURRENCY=10 bun run sync:load
```

## Correctness Checks

Harness fails if any client:

- misses expected live message count
- receives out-of-order `change_id` sequence
- cannot complete subscribe handshake
- cannot complete burst within timeout window

Harness reports:

- per-client message count
- first and last watermark received
- average delivery latency from mutation response to live message receipt

## Current Verified Example

Local verification run on 2026-04-14:

- clients: `3`
- tasks: `15`
- concurrency: `3`
- result: all clients received `15/15` live events in ascending watermark order
- observed average delivery latency: about `305 ms`

This is a local smoke/load signal, not a cloud benchmark claim.

## Recommended Phase Gate

Before closing sync milestones:

1. Run `bun run test:sync`.
2. Run `bun run sync:load`.
3. Record client count, mutation count, concurrency, and average latency.
4. Note whether any duplicate or out-of-order delivery occurred.

## Read Next

- [Operations overview](./overview.md)
- [Subscription protocol](../architecture/subscription-protocol.md)
- [Real-time sync model](../architecture/realtime-sync.md)
