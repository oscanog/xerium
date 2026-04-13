| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Current | 2026-04-13 | This document |

# Glossary

| Term | Meaning |
| --- | --- |
| single-tenant | isolated deployment stack for one customer, program, or trust boundary |
| GCP-native | primarily built from managed Google Cloud services |
| government-grade | high-assurance design posture; not a certification claim |
| change log | append-oriented journal of committed mutations |
| sync engine | worker that polls change log and broadcasts updates |
| polling | repeated indexed read pattern used for change detection |
| private connectivity | network path that keeps database off public internet |
| reference architecture | recommended system design that teams can implement and adapt |
| tenant boundary | scope of isolation for runtime, data, and access policy |
| optimistic update | temporary client-side state shown before canonical server confirmation |
| reconcile | client action that aligns optimistic state with committed server state |
| pool saturation | state where database connection demand exceeds configured pool capacity |
| watermark | last processed ordered change identifier for poller recovery |

