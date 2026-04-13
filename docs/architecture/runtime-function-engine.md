| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Current | 2026-04-14 | `src/runtime/` |

# Runtime Function Engine

Phase 2 introduces registered runtime functions instead of ad hoc request handlers. Goal: deterministic reads, atomic writes, explicit internal-action boundaries, and a job contract that cannot bypass those boundaries.

## Current Scope

- `Current`: function registry for queries, mutations, internal actions, and jobs
- `Current`: input and output validation at runtime boundaries
- `Current`: atomic mutation/action write path with change-log and audit helpers
- `Current`: internal actions restricted to `system` or `service_account` actors unless explicitly widened
- `Current`: job handlers orchestrate through internal actions
- `Planned`: persistent scheduler, cron storage, retry queue, and distributed worker execution

## Registered Bootstrap Functions

| Kind | Name | Purpose |
| --- | --- | --- |
| Query | `tasks.list` | deterministic read of task list |
| Mutation | `tasks.create` | create task and append change-log row in same transaction |
| Internal action | `tasks.markDone` | retry-safe system action that updates task, appends change, writes audit |
| Job | `tasks.completeFromJob` | manual/system job that routes through `tasks.markDone` |

## Registration Model

Each function definition declares:

- stable function name
- input schema
- output schema
- runtime kind
- handler implementation
- for queries: `deterministic: true`
- for actions and jobs: `retrySafe`
- for jobs: schedule metadata

Registry rejects duplicate names across all kinds.

## Execution Rules

### Queries

- validate input before execute
- operate on committed state only
- must return same output for same input and same committed state
- do not receive transaction, change-log, or audit helpers
- validate output before response leaves runtime

### Mutations

```text
validate input
-> open one transaction
-> write business rows
-> append change-log row through runtime helper
-> validate output
-> commit
```

Mutation handlers receive transaction context plus scoped helpers:

- `appendChange(...)`
- `appendAudit(...)`

## Internal Actions

Internal actions are not public API surface. They exist for system automation, replay, maintenance, and future control-plane flows.

Rules:

- actor type must be `system` or `service_account` by default
- action definition must declare `retrySafe`
- state-changing actions use same transaction and change-log helpers as mutations
- security or control-plane relevant writes add audit evidence in same transaction

## Jobs And Scheduled Work

Phase 2 defines contract, not full scheduler implementation.

Current rules:

- jobs carry explicit schedule metadata
- jobs execute under system/service-account identity
- job handlers should orchestrate via internal actions instead of writing database rows directly
- retry behavior must be declared at registration time

Current bootstrap job is manual trigger only. Persistent cron/interval execution belongs to later platform work.

## Error Contract

| Code | Status | Meaning |
| --- | --- | --- |
| `invalid_input` | `400` | input schema failed |
| `forbidden` | `403` | actor not allowed for action or job |
| `unknown_function` | `404` | name not registered |
| `conflict` | `409` | unique/write conflict |
| `constraint_error` | `422` | database constraint failed |
| `invalid_output` | `500` | handler returned shape outside contract |
| `internal_error` | `500` | unhandled runtime fault |

## Current File Map

- `src/runtime/engine.ts`
- `src/runtime/errors.ts`
- `src/runtime/task-functions.ts`
- `src/runtime/index.ts`
- `tests/phase2-runtime.test.ts`

## Read Next

- [Transaction contract](./transaction-contract.md)
- [Event taxonomy](./event-taxonomy.md)
- [Developer guide](../developer/guide.md)
- [Master phase tracker](../governance/phase-tracker.md)
