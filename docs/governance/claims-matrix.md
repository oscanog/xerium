| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Product owner, docs owner, reviewer | Current | 2026-04-13 | This document |

# Claims Matrix

Use this matrix before publishing any product, architecture, or security statement.

## Claim Rules

| Claim Type | Allowed Form | Required Evidence |
| --- | --- | --- |
| Performance | target or measured claim with workload scope | test date, region, workload notes, method |
| Cost | illustrative range with assumptions | tier assumptions, date, included services |
| Compliance | alignment-ready or control-ready wording | control mapping or review note |
| Security | architectural capability or verified control | design doc, config proof, or runbook |
| Availability | objective or observed metric | monitoring window and failure scope |

## Initial Reviewed Claims

| Claim | Status | Rule |
| --- | --- | --- |
| "Government-grade" | Allowed with qualifier | must remain design-posture wording only |
| "Sub-100 ms latency" | Not publishable as fact yet | use only as target-state with method qualifier |
| "Predictable cost" | Allowed with assumptions | tie to tenant size and service mix |
| "Vendor lock-in is lower" | Allowed as comparative framing | explain that GCP still remains infrastructure choice |
| "Audit-ready mutation history" | Allowed for target-state | depends on change-log integrity and retention rules |

## Review Trigger Events

- new benchmark
- new pricing comparison
- new security or compliance statement
- architecture change that affects runtime behavior
- incident that invalidates published claim

