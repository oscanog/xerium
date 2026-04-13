| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect | Current | 2026-04-14 | `src/realtime.ts` |

# Subscription Protocol

Phase 3 defines current WebSocket subscription protocol for ordered replay, reconnect recovery, and live fan-out.

## Current Scope

- `Current`: in-memory subscription registry keyed by channel per socket
- `Current`: replay-on-subscribe with global change watermark
- `Current`: reconnect by resubscribe with last seen change watermark
- `Current`: live delivery ordered by committed `change_id`
- `Current`: `tasks` channel invalidation and payload delivery
- `Current`: optimistic reconcile contract for clients
- `Planned`: persisted subscription state, auth-bound subscriptions, and multi-channel query registry

## Channel Registry

Current channel map:

| Channel | Match Rule | Payload |
| --- | --- | --- |
| `tasks` | `change.entityType == "task"` | canonical task change event |

Each socket stores one subscription state per channel:

- `cursor`: highest global change watermark already processed for that subscription
- `replayUntil`: snapshot watermark used during catch-up replay
- `pending`: live changes queued while replay is still draining

## Protocol Frames

### Client To Server

Subscribe or resume from watermark:

```json
{ "type": "subscribe", "channel": "tasks", "after": 42 }
```

Unsubscribe:

```json
{ "type": "unsubscribe", "channel": "tasks" }
```

Ping:

```json
{ "type": "ping", "lastSeenChangeId": 42 }
```

### Server To Client

Ready:

```json
{
  "type": "ready",
  "protocolVersion": 1,
  "channels": [],
  "serverWatermark": 42,
  "resumeSupported": true
}
```

Subscribed after replay flush:

```json
{
  "type": "subscribed",
  "channel": "tasks",
  "after": 47,
  "replayed": 2,
  "serverWatermark": 47
}
```

Change delivery:

```json
{
  "type": "task.changed",
  "channel": "tasks",
  "delivery": "live",
  "watermark": 48,
  "change": {
    "changeId": 48,
    "entityType": "task",
    "entityId": "task_123",
    "eventType": "task.created"
  }
}
```

Pong:

```json
{
  "type": "pong",
  "serverWatermark": 48,
  "lastSeenChangeId": 47
}
```

## Ordered Replay And Resume

Replay rules:

1. Client sends `subscribe` with `after = last seen change watermark`.
2. Server snapshots `replayUntil = max(processed watermark, latest committed DB watermark)`.
3. Server replays matching changes where `after < change_id <= replayUntil`.
4. While replay runs, newer live changes queue in `pending`.
5. Server flushes pending live changes in ascending `change_id`.
6. Server sends `subscribed` only after replay and pending flush complete.

Result:

- no out-of-order replay before newer live events
- reconnect can recover missed committed changes
- duplicate delivery stays safe because clients reconcile by `changeId` and entity identity

## Reconnect Contract

Client algorithm:

1. Track latest received `watermark` or `change.changeId`.
2. On disconnect, keep local state and latest watermark.
3. Reconnect socket.
4. Send `subscribe` with `after = latest watermark`.
5. Apply replayed changes first.
6. Resume normal live delivery after `subscribed` arrives.

If reconnect gap is too large or local cache is suspect, client should refresh canonical query state, then resubscribe from fresh watermark.

## Optimistic Update And Reconcile Contract

Current client contract:

- client may show optimistic task state immediately after mutation request
- canonical HTTP mutation response wins over local guess
- canonical WebSocket change event wins over stale optimistic state
- reconcile key is `entityId` plus highest seen `watermark`
- if optimistic state conflicts with canonical payload, replace optimistic copy with canonical payload
- if mutation fails, discard optimistic write and surface error

This contract is documented now; packaged client SDK helpers land later.

## Current File Map

- `src/realtime.ts`
- `src/server.ts`
- `src/contracts.ts`
- `tests/phase3-sync.test.ts`

## Read Next

- [Real-time sync model](./realtime-sync.md)
- [Runtime function engine](./runtime-function-engine.md)
- [Sync load plan](../operations/sync-load-plan.md)
