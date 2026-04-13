# XERIUM Day-1 Scaffold

Minimal Bun-native day-1 vertical slice for XERIUM:

- Hono HTTP API
- Bun WebSocket endpoint
- PostgreSQL system-of-record
- PgBouncer container included for later pool validation
- change-log table plus polling sync loop
- runtime registry for queries, mutations, internal actions, and jobs
- one business entity: `tasks`

## Quick Start

1. Local `.env` is already seeded for dev. If you want a different password or port, edit it first.
2. Start local data services:

   ```bash
   docker compose up -d
   ```

3. Install dependencies:

   ```bash
   bun install
   ```

4. Apply schema:

   ```bash
   bun run migrate
   ```

5. Start app:

   ```bash
   bun run dev
   ```

## Current Endpoints

- `GET /health`
- `POST /api/setup/bootstrap`
- `POST /api/auth/dev/sign-in`
- `GET /api/auth/me`
- `GET /api/projects/:projectId`
- `POST /api/projects/:projectId/memberships`
- `PATCH /api/projects/:projectId/memberships/:userId`
- `POST /api/auth/sessions/revoke`
- `POST /api/projects/:projectId/auth-providers`
- `POST /api/projects/:projectId/api-keys`
- `POST /api/projects/:projectId/service-accounts`
- `GET /api/tasks`
- `POST /api/tasks`
- `GET /api/changes?after=0`
- `WS /ws`

## WebSocket Messages

Client to server:

```json
{ "type": "subscribe", "channel": "tasks", "after": 42 }
```

```json
{ "type": "unsubscribe", "channel": "tasks" }
```

```json
{ "type": "ping", "lastSeenChangeId": 42 }
```

Server to client:

```json
{
  "type": "ready",
  "protocolVersion": 1,
  "channels": [],
  "serverWatermark": 42,
  "resumeSupported": true
}
```

```json
{
  "type": "subscribed",
  "channel": "tasks",
  "after": 42,
  "replayed": 0,
  "serverWatermark": 42
}
```

```json
{
  "type": "task.changed",
  "channel": "tasks",
  "delivery": "live",
  "watermark": 43,
  "change": {
    "changeId": 43,
    "entityType": "task",
    "entityId": "task_123",
    "eventType": "task.created",
    "tenantScope": "local",
    "payload": {
      "id": "task_123",
      "title": "First task",
      "status": "open"
    },
    "createdAt": "2026-04-13T00:00:00.000Z"
  }
}
```

## Notes

- This is smallest vertical slice, not full platform.
- Runtime now executes registered queries, mutations, internal actions, and jobs with Zod input/output contracts.
- Sync engine currently polls `change_log`; no optimistic client SDK yet.
- Auth bootstrap, session auth, project membership admin, auth-provider review gate, API key issuance, and service-account issuance are now implemented.
- Bearer session auth is current protected-route path. API-key and service-account request auth are still deferred.
- App builds `DATABASE_URL` automatically from `POSTGRES_*` env vars when full URL is not set.
- Default local app connection uses PostgreSQL on `15432` for first smoke runs. PgBouncer is exposed on `16432` for later pool validation.
