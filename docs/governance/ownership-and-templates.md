| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Docs owner, tech lead, reviewer | Current | 2026-04-13 | This document |

# Ownership And Templates

## Ownership Model

| Area | Owner |
| --- | --- |
| product pages | product lead plus architecture reviewer |
| architecture pages | staff engineer or architect |
| security pages | security owner plus platform reviewer |
| operations pages | platform or SRE owner |
| developer pages | application platform owner |
| phase tracker | `xerium-program-manager` or human team lead only |
| governance pages | docs owner |

## Review Cadence

- product and cost pages: monthly or before external sharing
- architecture and developer pages: on architecture change
- security and operations pages: before production launch and after incidents
- governance pages: quarterly or on process change

## Stale-Claim Process

1. Reviewer flags stale or unsupported statement.
2. Docs owner downgrades claim to `Planned` or `Target-state` if evidence missing.
3. Page gets fresh review date only after fix or explicit exception note.
4. Product pages must link supporting architecture or operations proof before claiming feature completeness.
5. Master task creation and phase status changes happen in `docs/governance/phase-tracker.md` under program-manager ownership.

## Release Notes Template

```md
# Release Notes - YYYY-MM-DD

## Summary

## Added

## Changed

## Fixed

## Risks / Follow-up

## Evidence Links
```

## Architecture Decision Record Template

```md
# ADR-XXX: Short Title

## Status

## Context

## Decision

## Consequences

## Alternatives Considered

## Evidence Links
```
