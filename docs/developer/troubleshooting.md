| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Application engineer, operator | Current | 2026-04-14 | `src/cli/index.ts`, `src/sdk/index.ts`, `package.json` |

# Troubleshooting

This page covers current runtime issues plus Phase 6 SDK and CLI problems. Start here after `bun run check` or `bun run test` fails, or when local project state looks wrong.

## SDK Generation Drift

Likely causes:

- `src/contracts.ts` changed but `src/sdk/generated/` was not regenerated
- `src/sdk-metadata.ts` changed without regenerating operation artifacts
- checked-in generated files came from older reviewed contracts

Check:

- run `bun run generate:sdk`
- run `bun run check`
- run `bun run test`
- review diffs in `src/sdk/generated/contracts.ts` and `src/sdk/generated/operations.ts`

## CLI Wrote State To The Wrong Directory

Likely causes:

- command ran from a different working directory than expected
- shell home directory resolved to a different user profile
- automation or test flow omitted `--cwd` or `--home-dir`

Check:

- workspace link file at `<cwd>/.xerium/project-link.json`
- session profile file at `<home>/.xerium/session-profile.json`
- command flags for `--cwd` and `--home-dir`

## Saved Session Exists But Protected Routes Return 401

Likely causes:

- session was revoked
- wrong `baseUrl` was saved in session profile
- stale bearer token after auth changes

Check:

- rerun `bun run cli -- dev health --base-url <url>`
- inspect saved session profile and confirm `baseUrl`
- sign in again through `POST /api/auth/dev/sign-in` or rerun CLI bootstrap for a fresh local owner

## Project Link Exists But Console Calls Fail

Likely causes:

- linked project belongs to a different team than the signed-in user
- session profile and project link point at different `baseUrl` values
- project was archived or deleted after link creation

Check:

- rerun `bun run cli -- project link --project-id <id>`
- confirm `GET /api/projects/:projectId` succeeds before `GET /api/projects/:projectId/console`
- inspect current membership through `GET /api/auth/me`

## Database Connections Exhausted

Likely causes:

- app bypassing PgBouncer
- pool too small for concurrency shape
- leaked idle transactions

Check:

- PgBouncer stats
- Cloud SQL active connections
- app transaction lifetime and retry behavior

## WebSocket Reconnect Storm

Likely causes:

- deployment churn
- network edge instability
- sync engine backlog delaying updates

Check:

- revision rollout timing
- edge error logs
- fan-out backlog and reconnect rate metrics

## Mutation Succeeds But Clients Do Not Update

Likely causes:

- change-log row missing from transaction
- poller watermark stuck
- subscription key mismatch

Check:

- committed change-log entries
- poller last processed change
- server-side subscription routing

## Migration Drift

Likely causes:

- manual database edits
- out-of-order migration application
- environment-specific schema patches

Check:

- migration history table
- schema diff against expected version
- rollback notes for last release

## Slow End-To-End Latency

Likely causes:

- underindexed poll query
- oversized payload fan-out
- database or pool saturation

Check:

- poll query plan
- payload size distribution
- Cloud Run concurrency and PgBouncer wait time

## Upgrade Guidance

When pulling a new reviewed SDK or CLI slice:

1. Run `bun install` if dependency locks or Bun version moved.
2. Run `bun run generate:sdk` to refresh checked-in generated artifacts.
3. Run `bun run check`.
4. Run `bun run test`.
5. If local session or project state behaves strangely, remove local `.xerium` state, then rerun CLI bootstrap or project link.
6. If generated artifacts change unexpectedly, review the matching contract and metadata diffs before commit.
