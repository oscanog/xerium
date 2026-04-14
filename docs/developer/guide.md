| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Application engineer | Current | 2026-04-14 | This document |

# Developer Guide

This guide covers local workflow, TypeScript boundaries, validation approach, migrations, and day-1 path to a first real-time feature. Phase 6 SDK and CLI examples live in [SDK and CLI examples](./sdk-cli-examples.md). Troubleshooting and upgrade steps live in [Troubleshooting](./troubleshooting.md).

## Local Development

Recommended local stack:

- Bun plus Hono app process
- PostgreSQL container
- PgBouncer container
- optional local reverse proxy for parity testing

Local goals:

- keep same logical boundaries as cloud deployment
- test pooled DB access, not direct app-to-database shortcuts
- exercise migration path and change-log writes in development

## TypeScript Boundaries

- shared domain types live in one contract layer
- API request and response shapes are explicit
- database row shapes must not leak directly to clients without mapping
- change-log event shape gets its own versioned contract

## Validation Approach

- validate every external API boundary
- prefer Zod-style schema definitions that can drive runtime checks and OpenAPI-style docs
- fail closed on malformed mutations
- treat validation errors as first-class product behavior, not generic 500s

## API Conventions

- use clear resource naming
- separate command-style mutations from read endpoints where useful
- include idempotency strategy for retried writes
- make subscription payloads stable enough for client reconciliation
- register queries, mutations, internal actions, and jobs through one runtime catalog
- keep internal actions off public API paths unless explicitly promoted and reviewed

## Runtime Function Model

- queries are deterministic and side-effect free
- mutations own external durable writes
- internal actions own system and automation writes behind actor gates
- jobs orchestrate internal actions; they do not bypass runtime boundaries
- runtime validates both input and output contracts before values leave handler

## Current Auth Bootstrap

- first-owner setup uses `POST /api/setup/bootstrap`
- later local sign-in uses `POST /api/auth/dev/sign-in`
- protected routes expect `Authorization: Bearer <sessionToken>`
- session auth is current request path; API keys and service-account keys are issued now but request auth for them is deferred
- project membership and auth-admin routes follow [Auth and access model](../architecture/auth-access-model.md)

## Migrations And Versioning

- schema changes are versioned and reversible where practical
- destructive changes require backup and rollback note
- change-log contract changes need compatibility review
- client-facing event changes need migration note before release
- query and mutation semantics must follow [Transaction contract](../architecture/transaction-contract.md)
- runtime registration and error semantics follow [Runtime function engine](../architecture/runtime-function-engine.md)
- canonical migration sequencing and rollback guidance live in [Migration strategy](./migrations.md)

## Day-1 Path To First Real-Time App

1. Model one business entity and one mutation path.
2. Write transaction so primary row and change-log row commit together.
3. Expose read endpoint and subscription contract for that entity.
4. Connect client over WebSocket and subscribe.
5. Add optimistic UI only after canonical reconcile path works.

## Phase 6 SDK And CLI Scaffold

Current Phase 6 implementation slice adds:

- reviewed client metadata in `src/sdk-metadata.ts`
- SDK transport and feature entrypoints under `src/sdk/`
- CLI entrypoint and commands under `src/cli/`
- generated SDK contract artifacts from `bun run generate:sdk`

Current developer commands:

- `bun run generate:sdk`
- `bun run cli -- bootstrap ... [--cwd <path>] [--home-dir <path>]`
- `bun run cli -- project link --project-id <id> [--cwd <path>] [--home-dir <path>]`
- `bun run cli -- dev health --base-url http://127.0.0.1:3000`

Current supporting docs:

- examples for auth, queries, mutations, and subscriptions live in [SDK and CLI examples](./sdk-cli-examples.md)
- upgrade and failure recovery guidance live in [Troubleshooting](./troubleshooting.md)

Phase 6 stays on reviewed JSON APIs plus `/ws`; it does not wrap browser-only `/app` routes.

## Planned Additions

- generated API reference from validation schemas
- hot reload workflow tuned for Bun and local container parity
- packaged release automation for external SDK distribution
- interactive CLI helpers beyond the current command surface
