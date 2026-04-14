| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, SDK DX, project manager | Current | 2026-04-14 | `src/contracts.ts`, `src/runtime/index.ts`, `src/server.ts`, `src/control-plane.ts`, `src/sdk-metadata.ts` |

# SDK And CLI Boundary Plan

Task 6.1 defines the Phase 6 package boundary and generation flow without starting broad SDK or CLI implementation.

## Current Reviewed Input Surface

- shared request, response, entity, and sync schemas live in `src/contracts.ts`
- runtime function names and current query or mutation inventory live in `src/runtime/index.ts`
- reviewed JSON HTTP routes live in `src/server.ts`
- reviewed browser-session control-plane routes live in `src/control-plane.ts`, but they remain browser-only for Phase 6
- current auth for JSON clients is bearer session token from `POST /api/setup/bootstrap` or `POST /api/auth/dev/sign-in`
- current realtime client surface is the `tasks` channel on `GET /api/tasks`, `POST /api/tasks`, and WebSocket path `/ws`

Reviewed JSON routes for the first SDK surface:

- `POST /api/setup/bootstrap`
- `POST /api/auth/dev/sign-in`
- `GET /api/auth/me`
- `GET /api/projects/:projectId`
- `GET /api/projects/:projectId/console`
- `POST /api/teams/:teamId/projects`
- `PATCH /api/projects/:projectId`
- `POST /api/projects/:projectId/lifecycle`
- `POST /api/projects/:projectId/memberships`
- `PATCH /api/projects/:projectId/memberships/:userId`
- `POST /api/auth/sessions/revoke`
- `POST /api/projects/:projectId/auth-providers`
- `POST /api/projects/:projectId/api-keys`
- `POST /api/projects/:projectId/service-accounts`
- `GET /api/tasks`
- `POST /api/tasks`
- `GET /api/changes` stays out of the first generated SDK surface because the approved client subscription path is WebSocket replay and live delivery through `/ws`

## Approved Package Boundary And Artifact Paths

Phase 6 stays inside the current Bun and TypeScript repository. It does not introduce a monorepo split or a second publishing system.

Approved artifact paths:

- `src/sdk/index.ts`
  Public SDK entrypoint that re-exports approved client factories, generated types, and first-slice helpers.
- `src/sdk/client.ts`
  Shared HTTP transport, request options, error normalization, and bearer-session handling.
- `src/sdk/auth.ts`
  Bootstrap, dev sign-in, current-user, and session-revoke helpers backed by reviewed JSON routes only.
- `src/sdk/projects.ts`
  Project detail, project console, project admin, membership, provider, API-key, and service-account helpers.
- `src/sdk/tasks.ts`
  Task list, task create, and task subscription helpers for the verified Phase 2-3 slice.
- `src/sdk/realtime.ts`
  WebSocket client for `/ws`, subscribe messages, replay handshake, and task live updates.
- `src/sdk/generated/contracts.ts`
  Generated and checked-in type and schema re-exports derived from the reviewed contract list.
- `src/sdk/generated/operations.ts`
  Generated and checked-in operation manifest derived from `src/sdk-metadata.ts`.
- `src/cli/index.ts`
  CLI entrypoint for the `xerium` command.
- `src/cli/config.ts`
  Local profile and linked-project config load and save helpers.
- `src/cli/commands/bootstrap.ts`
  First-owner setup and session capture flow.
- `src/cli/commands/dev.ts`
  Local-dev command group that wraps approved repo workflows instead of inventing a second environment manager.
- `src/cli/commands/project-link.ts`
  Project selection and local link persistence flow backed by reviewed JSON APIs.
- `src/sdk-metadata.ts`
  Reviewed machine-readable catalog for current JSON routes, auth mode expectations, and realtime surface.
- `scripts/generate-sdk-contracts.ts`
  Generation step for checked-in SDK contract artifacts.
- `tests/phase6-sdk-types.test.ts`
  Generated contract parity and operation-catalog coverage checks.
- `tests/phase6-cli-e2e.test.ts`
  Developer bootstrap and project-link end-to-end coverage.
- `docs/operations/sdk-cli-verification-plan.md`
  Phase 6 verification plan for parity and CLI end-to-end coverage.

## Approved Public Entrypoints

SDK entrypoint rules:

- `src/sdk/index.ts` is the only top-level SDK import path for the first slice
- feature helpers are grouped by current reviewed surfaces, not by internal runtime module layout
- HTML control-plane form routes under `/app` are not part of the generated SDK surface
- browser-session cookie automation is not part of the first SDK surface; SDK and CLI use bearer session tokens for JSON routes

Approved first-slice SDK entrypoints:

- `createClient(config)`
  Base JSON client with typed auth, project, and task helpers.
- `createRealtimeClient(config)`
  WebSocket client for `/ws` with the current `tasks` subscription surface only.
- `client.auth.bootstrap`
  Maps to `POST /api/setup/bootstrap`.
- `client.auth.devSignIn`
  Maps to `POST /api/auth/dev/sign-in`.
- `client.auth.currentUser`
  Maps to `GET /api/auth/me`.
- `client.auth.revokeSession`
  Maps to `POST /api/auth/sessions/revoke`.
- `client.projects.get`
  Maps to `GET /api/projects/:projectId`.
- `client.projects.console`
  Maps to `GET /api/projects/:projectId/console`.
- `client.projects.create`
  Maps to `POST /api/teams/:teamId/projects`.
- `client.projects.update`
  Maps to `PATCH /api/projects/:projectId`.
- `client.projects.setLifecycle`
  Maps to `POST /api/projects/:projectId/lifecycle`.
- `client.projects.addMember`
  Maps to `POST /api/projects/:projectId/memberships`.
- `client.projects.setMemberRole`
  Maps to `PATCH /api/projects/:projectId/memberships/:userId`.
- `client.projects.upsertAuthProvider`
  Maps to `POST /api/projects/:projectId/auth-providers`.
- `client.projects.createApiKey`
  Maps to `POST /api/projects/:projectId/api-keys`.
- `client.projects.createServiceAccount`
  Maps to `POST /api/projects/:projectId/service-accounts`.
- `client.tasks.list`
  Maps to `GET /api/tasks`.
- `client.tasks.create`
  Maps to `POST /api/tasks`.
- `client.tasks.subscribe`
  Uses WebSocket `/ws` with the current `tasks` channel contract.

## Versioning Rules

- root `package.json` remains the single version source for the repo, SDK, and CLI until a later approved packaging split exists
- `src/sdk/` and `src/cli/` move together under one version in Phase 6
- generated artifacts must include a banner comment that records the source version and source file list used for generation
- additive SDK helpers, additive schema fields, and additive CLI flags can ship in a minor version as long as old behavior remains valid
- breaking changes to approved endpoint semantics, generated type shape, auth expectations, or CLI flags require an explicit compatibility note and a deliberate version bump
- docs-only or example-only changes can ship in a patch version

## Generated Type Publication Plan

- source of truth stays in `src/contracts.ts`
- reviewed transport and operation metadata stays in `src/sdk-metadata.ts`
- generation does not parse HTML control-plane routes or scrape source text from `src/server.ts`
- `scripts/generate-sdk-contracts.ts` reads a curated export list from the contract layer plus the reviewed operation catalog
- generator outputs are checked in at `src/sdk/generated/contracts.ts` and `src/sdk/generated/operations.ts`
- CLI imports the generated operation and type layer from `src/sdk/`; it does not keep a second handwritten contract copy
- the first generation path is repo-local and checked in; a public discovery endpoint is not required in this slice
- `tests/phase6-sdk-types.test.ts` is the release gate for schema parity, approved operation coverage, and exclusion of unreviewed endpoints

## First CLI Scope

Approved first CLI scope:

- `xerium bootstrap`
  Calls `POST /api/setup/bootstrap`, captures the returned session token, and optionally stores a local profile plus initial project selection.
- `xerium dev ...`
  Local-dev group that wraps current repo workflows such as container startup, migration, and local health checks without inventing cloud or deployment behavior.
- `xerium project link`
  Validates access with `GET /api/projects/:projectId`, records the linked project locally, and reuses the current bearer session path.

CLI rules for the first slice:

- CLI commands call reviewed JSON APIs only
- CLI does not automate browser-only `/app` form routes
- CLI does not add API-key or service-account request auth in the first slice
- CLI local config is repo-local for linked project state and user-local for session profiles; exact file names are chosen in implementation, but the split must stay explicit

## Explicit Non-Goals

- wrapping `/app` HTML flows inside the SDK or CLI
- inviting users or implementing approval workflows
- unarchive or restore flows
- API-key or service-account request auth
- cloud project creation, environment promotion, or deployment automation
- a second publishing system or package registry workflow in the first slice

## Approval Outcome

- Task 6.1 is approved for Phase 6
- Task 6.2 may now add only narrow metadata or contract additions needed for SDK generation and project-linking
- Task 6.3 may now finalize parity and CLI end-to-end verification planning against this approved boundary