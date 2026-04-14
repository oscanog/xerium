| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| QA, SDK DX, project manager | Current | 2026-04-14 | `docs/architecture/sdk-cli-boundary-plan.md`, `src/sdk-metadata.ts` |

# SDK And CLI Verification Plan

Task 6.3 defines the verification gate for the Phase 6 SDK and CLI slice before broad implementation begins.

## Verification Scope

- generated contract parity for approved JSON and realtime surfaces
- CLI bootstrap and project-link confidence on top of current auth and project APIs
- proof that the first SDK slice stays inside reviewed Phase 2-5 behavior
- visibility for gaps before Phase 6 closeout

## Planned Test Files

`tests/phase6-sdk-types.test.ts`

- verifies every approved JSON operation in `src/sdk-metadata.ts` maps to a reviewed schema pair from `src/contracts.ts`
- verifies the generated operation manifest excludes browser-only `/app` routes
- verifies the generated operation manifest excludes unapproved auth paths such as API-key and service-account request auth
- verifies task subscription generation uses `/ws`, `subscribeMessageSchema`, and `syncMessageSchema`
- verifies generated type names remain stable for current auth, project, and task helpers

`tests/phase6-cli-e2e.test.ts`

- bootstraps a first owner and first project through the CLI flow using `POST /api/setup/bootstrap`
- signs in through the current dev path when bootstrap is not the entrypoint
- links a project locally by validating `GET /api/projects/:projectId`
- exercises task list and task create through the generated SDK surface after project link
- opens a `/ws` connection and verifies task subscription handshake plus at least one live update
- exercises at least one current session-auth admin read path such as `GET /api/projects/:projectId/console` without touching browser-only `/app` routes

## Deliverable To Verification Mapping

- client SDK package structure
  Covered by import-path and generated-manifest assertions in `tests/phase6-sdk-types.test.ts`.
- generated shared types and contract publishing flow
  Covered by schema parity checks and checked-in artifact verification in `tests/phase6-sdk-types.test.ts`.
- local dev CLI and project bootstrap commands
  Covered by bootstrap, dev sign-in, and project-link flow in `tests/phase6-cli-e2e.test.ts`.
- developer examples for queries, mutations, subscriptions, and auth flows
  Covered indirectly by the same end-to-end path; examples remain blocked from closeout if they diverge from the tested path.
- troubleshooting and upgrade guidance
  Reviewed manually during PM closeout and must reference the same commands used in the end-to-end test path.

## Planned Verification Commands

- `bun run check`
- `bun run test`
- `bun test tests/phase6-sdk-types.test.ts`
- `bun test tests/phase6-cli-e2e.test.ts`

## Phase Gate

Before PM approves the first broad implementation slice:

1. Task 6.1 boundary note must be approved.
2. Task 6.2 metadata file or narrow contract additions must exist and stay inside reviewed Phase 2-5 behavior.
3. This verification plan must map every Phase 6 deliverable to either parity or end-to-end coverage.

Before Phase 6 can close:

1. `tests/phase6-sdk-types.test.ts` must pass.
2. `tests/phase6-cli-e2e.test.ts` must pass.
3. `bun run check` and `bun run test` must pass with the new SDK and CLI slice included.
4. Any uncovered gap must be explicitly deferred in the PM tracker.