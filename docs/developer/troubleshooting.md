| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Application engineer, operator | Blueprint | 2026-04-13 | This document |

# Troubleshooting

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

