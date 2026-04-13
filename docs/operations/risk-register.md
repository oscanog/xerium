| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Operator, architect, product owner | Blueprint | 2026-04-13 | This document |

# Risk Register

This register tracks major known gaps between blueprint intent and hardened production reality.

| ID | Risk | Status | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R-01 | Real-time latency claim not benchmarked yet | Open | High | Publish no hard numbers without measured test method |
| R-02 | Offline support not delivered in initial stack | Accepted | Medium | Keep labeled `Planned`; do not imply shipped |
| R-03 | RLS policy design may become complex for some domains | Open | High | start narrow, test with real role matrix, document exceptions |
| R-04 | Pool misconfiguration can create false confidence under load | Open | High | monitor queue depth, test concurrency limits, tune per tenant |
| R-05 | Change-log growth may increase storage and poll cost | Open | Medium | define retention and archival policy early |
| R-06 | Sidecar deployment model may need revision for very high scale | Watching | Medium | validate with load test before enterprise commitments |
| R-07 | Compliance language could outrun evidence | Open | High | enforce claims matrix and review cadence |
| R-08 | Migration effort from managed backends may be underestimated | Open | Medium | require discovery phase before cutover dates |

## Review Rules

- review before each production launch
- update after incident, benchmark, or architecture decision
- never close a risk without noting evidence or accepted tradeoff

