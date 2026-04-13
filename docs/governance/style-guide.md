| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Docs owner, reviewer, contributor | Current | 2026-04-13 | This document |

# Documentation Style Guide

## Required Metadata Block

Every Markdown file starts with:

| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| `who this is for` | `Current`, `Planned`, `Blueprint`, or `Target-state` | `YYYY-MM-DD` | `This document` or canonical source |

## Truth Rules

- `Current` means implemented or directly verified.
- `Planned` means intended soon, but not yet delivered.
- `Blueprint` means design guidance for current docs set.
- `Target-state` means full reference architecture goal.

Never write shipped-language for `Planned` or `Target-state` capabilities.

## Writing Rules

- lead with direct statement of what page is for
- keep terms consistent with [Glossary](./glossary.md)
- use tables for comparisons and responsibilities
- include qualifiers for cost, performance, and compliance claims
- prefer explicit system names over vague phrases like "platform magic"

## Allowed Tone

- crisp
- technical
- evidence-driven
- confident without pretending proof does not exist

## Disallowed Patterns

- certification claims without proof
- benchmark claims without method and date
- mixed naming for same subsystem
- product claims that outrun architecture or operations docs

## Canonical Terms

- single-tenant
- GCP-native
- government-grade
- change log
- sync engine
- polling
- private connectivity
- reference architecture

