| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Blueprint | 2026-04-13 | This document |

# Product FAQ

## Is XERIUM a product or a blueprint?

Today, docs describe a **reference architecture and operating model**. Some capabilities are target-state, not yet fully packaged product behavior.

## What does "government-grade" mean here?

It means **control-ready design posture**: private networking, auditable mutations, clear ownership boundaries, least privilege, and evidence-driven operations. It does **not** mean a certification already exists.

## Why single-tenant?

Single-tenant deployment keeps blast radius, billing, compliance boundaries, and data location easier to reason about. It trades some fleet efficiency for control and clarity.

## Why GCP-native instead of heavier orchestration?

Cloud Run, Cloud SQL, Secret Manager, Cloud Armor, and load balancing cover most needs for small and midsize teams without introducing cluster operations too early.

## Why PostgreSQL plus polling instead of database event notifications?

This reference architecture prefers polling against a change log because it scales more predictably for high mutation rates and avoids tying fan-out behavior to database notification limits.

## Is offline support included?

`Planned`. Initial docs assume online-first clients with reconnect handling and optimistic update patterns designed for future offline extension.

## Does XERIUM lock teams into GCP?

Infrastructure is GCP-native by choice, but application contracts stay closer to standard HTTP, WebSocket, PostgreSQL, and TypeScript patterns than to proprietary backend runtimes.

## Who should not use XERIUM?

Teams that want zero cloud ownership, fully managed multitenant SaaS abstractions, or strong reasons to standardize on another hyperscaler should look elsewhere.

