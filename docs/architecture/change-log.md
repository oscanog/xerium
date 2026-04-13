| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, operator | Blueprint | 2026-04-13 | This document |

# Change-Log Model

The change log is an append-oriented journal of committed mutations. It exists to support real-time sync, auditability, replay, and operational diagnostics without making application state depend on transient push mechanics.

## Responsibilities

- record durable mutation metadata
- provide ordered feed for sync engine
- support audit trail and incident review
- enable recovery from process restart through watermark replay

## Conceptual Record Shape

Each entry should capture:

- monotonically increasing change identifier
- tenant or deployment scope
- entity type and entity identifier
- operation kind such as create, update, delete, or custom event
- actor or service principal when available
- commit timestamp
- minimal payload or payload reference needed for fan-out and traceability

## Write Rules

- Primary table change and change-log insert happen in same transaction.
- No external broadcast occurs before transaction commit.
- Log writes are append-only; correction happens through new changes, not in-place rewrites.
- Sync engine reads by ordered watermark, not by wall-clock guesswork.

## Operational Guidance

- index by ordered identifier and tenant scope
- keep payloads lean to protect storage and poll speed
- archive or compact old entries with explicit retention policy
- treat log growth as both cost signal and product usage signal

## Audit Relationship

The change log is **audit-ready**, not full compliance evidence by itself. Formal audit posture still needs:

- principal identity integrity
- immutable retention policy
- access logging for reads and admin actions
- export path for investigations

## Status

- `Target-state`: standard change-log contract across all mutation handlers
- `Planned`: archival and compaction policy
- `Planned`: replay tooling for targeted investigation and backfill

