| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Blueprint | 2026-04-13 | This document |

# XERIUM Principles

## 1. Simplicity Scales

Prefer one well-tuned Cloud Run service over heavier orchestration until measured demand proves need for more. Operational complexity is a cost center, not a badge.

## 2. Security By Default

Private connectivity, encrypted transport, secret isolation, and least privilege are baseline assumptions. Public exposure must be intentional, minimal, and auditable.

## 3. No Magic

Teams own database, code, and deployment account. Platform behavior should be explainable from docs, logs, metrics, and source rather than vendor-only internals.

## 4. Fail Safe, Not Fragile

PgBouncer absorbs connection spikes. Circuit breakers and bounded retries prevent cascading failures. Recovery plans matter as much as happy-path throughput.

## 5. Observable Systems Win

Every request path, database pressure point, and cost driver should be measurable. Teams should know what changed, why it changed, and what it costs.

## 6. Truth Before Marketing

Blueprint docs must distinguish `Current`, `Planned`, and `Target-state`. High-assurance language only works if every claim is evidence-backed and clearly scoped.

## 7. Portable By Intent

XERIUM is GCP-native, but it should avoid needless lock-in inside application code. Postgres, TypeScript, HTTP, and explicit contracts keep exits possible.

