| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Evaluator, operator | Blueprint | 2026-04-13 | This document |

# Cost Model

These numbers are **illustrative only**. They are not a quote, benchmark, or billing promise. Actual cost depends on region, request mix, data size, concurrency, egress, backup retention, and operator choices.

## Cost Drivers

- Cloud Run request volume, CPU allocation, and instance concurrency
- Cloud SQL tier, storage, backups, and HA setting
- network egress and load balancer usage
- log ingestion, metrics retention, and alert volume
- storage for exports, archives, and audit evidence

## Illustrative Monthly Ranges

| Tier | Example Shape | Estimated Cost | Assumptions |
| --- | --- | --- | --- |
| Development | Low traffic, single region, small PostgreSQL instance, basic logs | `$25-40` | No HA, modest storage, light traffic |
| Production | Moderate traffic, private networking, backups, standard monitoring | `$80-120` | Single tenant, predictable usage, no heavy analytics |
| Enterprise | Higher traffic, HA database, larger storage, tighter controls | `$300-500` | Single tenant, stricter ops requirements, more retention |

## Why Cost Can Stay Predictable

- single-tenant boundary makes noisy-neighbor math simpler
- Cloud Run scales by measured traffic instead of reserved clusters
- PostgreSQL stays familiar for performance tuning and storage planning
- direct ownership of cloud account avoids reseller markups and opaque pricing tiers

## Cost Review Rules

- Revalidate estimates whenever region, traffic shape, or HA posture changes.
- Link every published cost figure back to date, assumptions, and workload notes.
- Never compare cost without stating what operational burden is included or excluded.

## Related Reading

- [Product overview](./overview.md)
- [Getting started on GCP](../getting-started-gcp.md)
- [Claims matrix](../governance/claims-matrix.md)
