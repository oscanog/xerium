| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Mixed | Current | 2026-04-14 | `xerium-program-manager` |

# Master Phase Tracker

This is centralized XERIUM phase tracker.

## Ownership Rules

- Tracker owner: `xerium-program-manager`
- Task creation authority: team lead / project manager
- Other specialist roles may propose work, but they do not directly change phase status without program-manager approval
- Every task must list prerequisites, required skills, deliverable, and acceptance check

## Tracker Rules

- Every phase must include explicit subtasks, not only top-level deliverables.
- Every implementation phase must include test subtasks before phase close.
- Any feature touching project management, auth, tenancy, or admin GUI must include end-to-end coverage work.
- A deliverable checkbox cannot be marked complete without evidence or linked implementation artifact.

## Current Milestone Summary

| Phase | Status | Lead Skill | Notes |
| --- | --- | --- | --- |
| Phase 0. Foundation and governance | Complete | `xerium-program-manager` | baseline, tracker, and team system established |
| Phase 1. Core data and execution model | Complete | `xerium-senior-postgres-dba` | canonical model, contracts, docs, and schema tests accepted |
| Phase 2. Runtime function engine | Complete | `xerium-realtime-backend-engineer` | runtime catalog, validation, action gate, and job contract shipped |
| Phase 3. Sync and subscription correctness | Complete | `xerium-realtime-backend-engineer` | replay/resume protocol, E2E coverage, and load harness shipped |
| Phase 4. Identity, tenancy, and project access | Complete | `xerium-auth-identity-engineer` | hierarchy, session auth, role matrix, provider review gate, and auth tests shipped |
| Phase 5. Control plane GUI and admin console | Not started | `xerium-control-plane-frontend-engineer` | depends on Phase 4 plus backend admin APIs |
| Phase 6. SDK, CLI, and developer UX | Not started | `xerium-sdk-dx-engineer` | depends on Phases 2-5 |
| Phase 7. Cloud operations and security hardening | Not started | `xerium-senior-devops` | depends on Phases 1-6 baseline stability |
| Phase 8. Release readiness and milestone close | Not started | `xerium-qa-release-engineer` | depends on all earlier phases |

## Phase 0. Foundation And Governance

Status: `Complete`

Prerequisites:

- none

Required skills:

- `xerium-program-manager`
- `xerium-platform-architect`
- `xerium-senior-devops`

Deliverables:

- [x] Git repository initialized and baseline commit created
- [x] Documentation foundation created
- [x] Day-1 Bun, Hono, PostgreSQL, and WebSocket scaffold created
- [x] Local database, migration path, and smoke checks working
- [x] Agent team roster created at `.agents/skills/TEAM-ROSTER.md`
- [x] Master phase tracker created
- [x] Program manager approves Phase 1 scope and exit criteria

Acceptance checks:

- repo has clean baseline checkpoint
- tracker owner and specialist roles are defined
- next phase has explicit lead, prerequisites, and deliverables

Subtasks:

- [x] Initialize Git and create baseline commit
- [x] Create documentation foundation
- [x] Create day-1 backend scaffold
- [x] Stand up local PostgreSQL and migration flow
- [x] Create agent team roster and named role skills
- [x] Create centralized PM-owned phase tracker
- [x] Approve Phase 1 scope, subtasks, and exit criteria

## Phase 1. Core Data And Execution Model

Status: `Complete`

Prerequisites:

- Phase 0 acceptance complete

Required skills:

- `xerium-senior-postgres-dba`
- `xerium-platform-architect`
- `xerium-realtime-backend-engineer`

Deliverables:

- [x] canonical schema for users, identities, teams as tenant boundaries, projects, environments, deployments, and auth artifacts
- [x] migration strategy for additive and breaking schema changes
- [x] transactional contract for queries, mutations, and change-log events
- [x] canonical event taxonomy for runtime and admin actions
- [x] database constraints, indexes, and tenancy boundaries documented

Acceptance checks:

- schema supports project and tenant lifecycle without ambiguous ownership
- migration path exists for all new tables and critical constraints
- runtime and GUI work from one shared domain model

Subtasks:

- [x] Finalize canonical entity list and ownership model
- [x] Model users, identities, teams as tenant boundaries, projects, environments, deployments, sessions, API keys, service accounts, project auth providers, and audit records
- [x] Define canonical keys, foreign keys, unique constraints, and deletion rules
- [x] Define tenant and project ownership boundaries in database model
- [x] Draft migration ordering and rollback strategy
- [x] Define runtime event taxonomy for app, admin, and auth events
- [x] Add schema validation review by `xerium-platform-architect`
- [x] Add integration test plan for core schema invariants
- [x] Link architecture validation note and PM evidence

Implementation order:

1. Program manager locks entity scope and owner skills.
2. DBA designs canonical schema and constraints.
3. Platform architect validates tenancy, project, and lifecycle boundaries.
4. Backend engineer aligns change-log and runtime execution contracts.
5. Program manager records acceptance evidence and decides Phase 2 handoff.

Program manager action list:

- [x] Mark Phase 1 active
- [x] Confirm Phase 1 file ownership and implementation order
- [x] Review schema proposal with DBA and architect
- [x] Review migration and event-taxonomy docs
- [x] Record accepted scope changes and deferred items
- [x] Close Phase 1 only after tests and evidence are linked

Accepted scope decisions:

- team is Phase 1 tenant boundary
- project is product boundary inside team
- environment is runtime boundary inside project
- `project_auth_providers` stores auth-configuration metadata only, not provider secrets
- existing `tasks` table stays as bootstrap demo surface while Phase 1 model grows around it

Deferred items:

- full transactional runtime contract beyond current day-1 mutation path
- invitation lifecycle tables and approval workflows
- row-level security policy implementation
- provider-secret storage and rotation workflow
- separate tenant table if future control-plane requirements outgrow team-as-tenant model

Evidence links:

- schema: `src/db/schema.sql`
- schema tests: `tests/phase1-schema.test.ts`
- data model: `docs/architecture/data-model.md`
- event taxonomy: `docs/architecture/event-taxonomy.md`
- transaction contract: `docs/architecture/transaction-contract.md`
- architecture validation: `docs/architecture/phase1-validation.md`
- migration strategy: `docs/developer/migrations.md`
- verification commands: `bun run check`, `bun run migrate`, `bun run test:schema`

PM closeout:

- Phase 1 deliverables linked to implementation artifacts
- Phase 1 tests linked and verified
- Architect validation recorded and accepted
- Phase 2 may start using Phase 1 data model, event vocabulary, and transaction contract as required inputs

Phase 2 kickoff instructions:

- `xerium-program-manager` starts Phase 2 with one execution slice: query registration, mutation wrapper, and internal action contract
- `xerium-realtime-backend-engineer` owns runtime implementation
- `xerium-platform-architect` validates runtime boundary and function contract
- `xerium-senior-postgres-dba` validates transaction and change-log integrity
- Phase 2 must preserve Phase 1 schema contracts; no breaking schema drift without PM approval

## Phase 2. Runtime Function Engine

Status: `Complete`

Prerequisites:

- Phase 1 complete

Required skills:

- `xerium-realtime-backend-engineer`
- `xerium-platform-architect`
- `xerium-senior-postgres-dba`

Deliverables:

- [x] function registration model for queries, mutations, and internal actions
- [x] validation and error contract for function inputs and outputs
- [x] deterministic query execution rules
- [x] mutation transaction wrapper with change-log integration
- [x] background job and scheduled-work contract

Acceptance checks:

- runtime behavior is deterministic and documented
- write path preserves atomicity and traceability
- internal actions do not bypass audit and auth boundaries

Subtasks:

- [x] Define function registration contract for queries, mutations, actions, and internal jobs
- [x] Define input and output validation contract
- [x] Implement deterministic query execution rules
- [x] Implement mutation transaction wrapper with audit/change-log hooks
- [x] Define internal action execution and permission model
- [x] Define background-job and scheduled-work boundaries
- [x] Add integration tests for query, mutation, and action execution

Implementation order:

1. Program manager marks Phase 2 active and preserves Phase 1 schema contracts.
2. Realtime backend engineer builds runtime registry and execution wrappers.
3. Platform architect validates query, mutation, action, and job boundaries.
4. DBA validates atomic change-log and audit writes inside transaction wrapper.
5. QA maps runtime acceptance checks to integration tests and PM records evidence.

Program manager action list:

- [x] Mark Phase 2 active
- [x] Confirm Phase 2 uses Phase 1 contract without breaking schema drift
- [x] Review runtime registry, validation, and error-contract design
- [x] Review mutation, action, and job write-path boundaries
- [x] Review integration tests and evidence links
- [x] Close Phase 2 only after code, docs, and tests align

Accepted scope decisions:

- runtime registry is centralized in `src/runtime/`
- queries, mutations, actions, and jobs share one validation and error contract
- internal jobs must orchestrate through internal actions instead of writing database rows directly
- bootstrap HTTP flows continue to run under synthetic `system` actor until Phase 4 auth work lands
- Phase 2 defines job and schedule contract; persistent scheduler infrastructure is deferred

Deferred items:

- persistent cron or interval scheduler runner
- durable job queue and distributed worker ownership
- user/session-backed actor resolution at runtime boundary
- public contract discovery endpoint for generated SDK or admin tooling
- external idempotency-key persistence for client mutations

Evidence links:

- runtime engine: `src/runtime/engine.ts`
- runtime errors: `src/runtime/errors.ts`
- bootstrap task functions: `src/runtime/task-functions.ts`
- runtime entrypoint: `src/runtime/index.ts`
- API integration: `src/index.ts`
- contracts: `src/contracts.ts`
- database helpers: `src/db.ts`
- integration tests: `tests/phase2-runtime.test.ts`
- architecture note: `docs/architecture/runtime-function-engine.md`
- verification commands: `bun run check`, `bun run test:runtime`, `bun run test:schema`, `bun run test`

PM closeout:

- Phase 2 runtime contract and implementation artifacts are linked
- integration tests cover query validation, mutation atomicity, action gating, and job orchestration
- scheduler infra remains explicitly deferred; only contract is accepted in this phase
- Phase 3 may start using Phase 2 runtime catalog as required input

## Phase 3. Sync And Subscription Correctness

Status: `Complete`

Prerequisites:

- Phase 2 complete

Required skills:

- `xerium-realtime-backend-engineer`
- `xerium-senior-postgres-dba`
- `xerium-qa-release-engineer`

Deliverables:

- [x] subscription registry and invalidation model
- [x] ordered watermark and replay semantics
- [x] reconnect and resubscribe rules
- [x] optimistic update and reconcile contract
- [x] sync load-test plan and correctness checks

Acceptance checks:

- clients receive ordered updates for subscribed data
- reconnect path can recover from dropped connections
- sync correctness is measurable under load

Subtasks:

- [x] Define subscription registry and channel invalidation rules
- [x] Define ordered watermark, replay, and resume semantics
- [x] Define reconnect and resubscribe protocol
- [x] Define optimistic update and reconcile contract
- [x] Add sync correctness integration tests
- [x] Add load-test harness for high-update subscription paths
- [x] Add end-to-end realtime test covering create -> change-log -> websocket delivery

Implementation order:

1. Program manager marks Phase 3 active after Phase 2 closeout.
2. Realtime backend engineer implements channel registry, replay, resume, and live flush ordering.
3. DBA validates change-log watermark usage and replay query safety.
4. QA adds end-to-end and burst-order verification.
5. Program manager records sync evidence and decides Phase 4 handoff.

Program manager action list:

- [x] Mark Phase 3 active
- [x] Confirm Phase 3 keeps Phase 2 runtime contracts intact
- [x] Review replay, resume, and live ordering rules
- [x] Review end-to-end create -> change-log -> websocket proof
- [x] Review load-harness output and sync docs
- [x] Close Phase 3 only after test and load evidence are linked

Accepted scope decisions:

- subscription cursor uses global `change_id` watermark, not per-channel local counter
- replay snapshots latest committed watermark, not only already-processed poll watermark
- live changes arriving during replay queue and flush after replay in ascending order
- `subscribed` acknowledgement is emitted only after replay and pending flush complete
- optimistic update support is contract/documentation only in Phase 3; packaged client helpers stay deferred

Deferred items:

- persisted resume state across process restarts
- authenticated or tenant-scoped channel registration
- multi-channel query-derived subscription graph
- duplicate-send metrics endpoint and fan-out dashboarding
- offline cache and merge helpers in client SDK

Evidence links:

- sync hub: `src/realtime.ts`
- server bootstrap: `src/server.ts`
- websocket contracts: `src/contracts.ts`
- end-to-end sync tests: `tests/phase3-sync.test.ts`
- load harness: `scripts/phase3-sync-load.ts`
- sync model doc: `docs/architecture/realtime-sync.md`
- subscription protocol doc: `docs/architecture/subscription-protocol.md`
- load plan doc: `docs/operations/sync-load-plan.md`
- verification commands: `bun run check`, `bun run test:sync`, `bun run sync:load`, `bun run test`

PM closeout:

- ordered live delivery verified against burst write path
- reconnect replay verified with missed-change recovery
- end-to-end create -> change-log -> websocket path verified
- local load harness executed successfully and recorded monotonic watermarks
- Phase 4 may start using Phase 3 sync contract as required input

## Phase 4. Identity, Tenancy, And Project Access

Status: `Complete`

Prerequisites:

- Phases 1-3 complete

Required skills:

- `xerium-auth-identity-engineer`
- `xerium-security-compliance-engineer`
- `xerium-platform-architect`

Deliverables:

- [x] user, team, tenant, project, and environment hierarchy
- [x] session, token, API key, and service-account model
- [x] role and permission matrix for project-scoped access
- [x] auth-provider integration contract
- [x] audit trail for auth and admin changes

Acceptance checks:

- project access model is consistent across API, database, and Phase 5 GUI contract docs
- admin and member actions are traceable
- dangerous auth actions require explicit policy and review

Subtasks:

- [x] Define user, team as tenant boundary, project, and environment hierarchy
- [x] Define membership, roles, and scoped permissions
- [x] Define sessions, tokens, API keys, service accounts, and provider links
- [x] Define project-level admin and member flows
- [x] Define auth and admin audit event schema
- [x] Add integration tests for auth boundary enforcement
- [x] Add end-to-end tests for sign-in, project access, role changes, and session invalidation

Implementation order:

1. Program manager marks Phase 4 active after Phase 3 closeout.
2. Auth identity engineer implements bootstrap, sign-in, membership, session revoke, provider config, and key issuance flows.
3. Platform architect validates hierarchy and permission contract.
4. Security engineer validates review gate, hashed-secret storage, and audit evidence.
5. Program manager records API, docs, and test evidence before Phase 5 handoff.

Program manager action list:

- [x] Mark Phase 4 active
- [x] Confirm Phase 4 keeps team-as-tenant boundary from Phase 1
- [x] Review role matrix and protected route surface
- [x] Review dangerous auth action review gate
- [x] Review integration and end-to-end auth evidence
- [x] Close Phase 4 only after docs, API, and tests align

Accepted scope decisions:

- team remains tenant boundary in current implementation
- bearer session auth is current protected-route request principal
- API keys and service-account keys are issued in Phase 4, but request auth for them is deferred
- `dev` is current sign-in provider for local and test workflows
- auth-provider rows store integration metadata only, not provider secrets

Deferred items:

- invitation and approval workflow
- API-key request auth
- service-account request auth
- provider-secret storage and rotation
- step-up auth and multi-party approval for highest-risk admin actions

Evidence links:

- auth runtime: `src/runtime/auth-functions.ts`
- auth helpers: `src/auth.ts`
- auth data helpers: `src/auth-db.ts`
- API integration: `src/server.ts`
- contracts: `src/contracts.ts`
- auth model doc: `docs/architecture/auth-access-model.md`
- security posture: `docs/security/overview.md`
- integration tests: `tests/phase4-auth-runtime.test.ts`
- end-to-end tests: `tests/phase4-auth-e2e.test.ts`
- verification commands: `bun run check`, `bun run test:auth-runtime`, `bun run test:auth-e2e`

PM closeout:

- bootstrap, sign-in, project access, role change, provider review gate, and session revoke paths are implemented
- API key and service-account issuance are implemented with hashed-secret storage
- auth and admin mutations append change-log plus audit evidence
- Phase 5 may build control-plane GUI directly on Phase 4 route and permission contract

Phase 5 kickoff instructions:

- `xerium-program-manager` starts Phase 5 using Phase 4 auth and permission contract as fixed input
- `xerium-control-plane-frontend-engineer` owns GUI shell, project admin flows, and auth settings screens
- `xerium-auth-identity-engineer` stays attached for admin route integration and role-gating review
- `xerium-realtime-backend-engineer` supports admin activity views and status surfaces where realtime is needed

## Phase 5. Control Plane GUI And Admin Console

Status: `Not started`

Prerequisites:

- Phase 4 complete

Required skills:

- `xerium-control-plane-frontend-engineer`
- `xerium-auth-identity-engineer`
- `xerium-realtime-backend-engineer`

Deliverables:

- [ ] control-plane navigation shell
- [ ] project create, rename, archive, and delete flows
- [ ] tenant and membership management screens
- [ ] auth configuration and provider management screens
- [ ] runtime status, keys, and admin activity views
- [ ] access gating for admin and project-level roles

Acceptance checks:

- admin GUI exposes project and auth logic safely
- sensitive actions are role-gated and auditable
- core project-management flows work end to end

Subtasks:

- [ ] Define control-plane navigation and route model
- [ ] Build project create, rename, archive, and delete flows
- [ ] Build tenant, membership, and invite management flows
- [ ] Build auth/provider configuration flows
- [ ] Build runtime status, keys, and admin activity views
- [ ] Add role-based gating and dangerous-action confirmation UX
- [ ] Add end-to-end tests for core admin journeys across project and auth surfaces

## Phase 6. SDK, CLI, And Developer UX

Status: `Not started`

Prerequisites:

- Phases 2-5 complete

Required skills:

- `xerium-sdk-dx-engineer`
- `xerium-realtime-backend-engineer`
- `xerium-qa-release-engineer`

Deliverables:

- [ ] client SDK package structure
- [ ] generated shared types and contract publishing flow
- [ ] local dev CLI and project bootstrap commands
- [ ] developer examples for queries, mutations, subscriptions, and auth flows
- [ ] troubleshooting and upgrade guidance

Acceptance checks:

- developers can bootstrap a project with low ceremony
- generated types stay aligned with server contracts
- examples cover admin and app-developer paths

Subtasks:

- [ ] Define client SDK package boundaries and versioning model
- [ ] Define generated type publication flow from server contracts
- [ ] Build CLI bootstrap, local-dev, and project-link commands
- [ ] Create examples for queries, mutations, subscriptions, and auth flows
- [ ] Document upgrade, troubleshooting, and error-handling paths
- [ ] Add integration tests for generated type parity
- [ ] Add end-to-end developer bootstrap test from empty app to working project connection

## Phase 7. Cloud Operations And Security Hardening

Status: `Not started`

Prerequisites:

- Phases 1-6 stable

Required skills:

- `xerium-senior-devops`
- `xerium-security-compliance-engineer`
- `xerium-senior-postgres-dba`

Deliverables:

- [ ] cloud deployment modules and environment promotion path
- [ ] secret, key, and IAM model
- [ ] monitoring, logging, alerts, and cost dashboards
- [ ] backup, restore, and incident runbooks
- [ ] hardening checklist and security review signoff

Acceptance checks:

- cloud runtime can deploy and roll back safely
- observability covers runtime, database, auth, and admin surfaces
- security posture is documented and testable

Subtasks:

- [ ] Build cloud deployment modules and environment promotion flow
- [ ] Define secret, key, IAM, and workload identity model
- [ ] Configure monitoring, logging, traces, alerts, and cost dashboards
- [ ] Build backup, restore, and incident runbooks
- [ ] Validate security hardening checklist and signoff path
- [ ] Add integration checks for deploy, migrate, rollback, and restore workflows
- [ ] Add end-to-end environment smoke test for deployed project, auth, and admin surfaces

## Phase 8. Release Readiness And Milestone Close

Status: `Not started`

Prerequisites:

- Phases 1-7 complete

Required skills:

- `xerium-qa-release-engineer`
- `xerium-program-manager`
- all phase leads

Deliverables:

- [ ] compatibility gap list closed or explicitly deferred
- [ ] end-to-end regression suite and smoke suite
- [ ] end-to-end coverage for project lifecycle, auth lifecycle, realtime sync, and admin console
- [ ] milestone release checklist
- [ ] production cutover and rollback plan
- [ ] final PM signoff on scope, risk, and readiness

Acceptance checks:

- milestone has named owner and explicit exit evidence
- deferred items are documented, not forgotten
- release risk is understood before launch

Subtasks:

- [ ] Build cross-phase traceability list from deliverables to tests
- [ ] Finalize end-to-end regression matrix
- [ ] Run release smoke suite on candidate build
- [ ] Run end-to-end suite for project management, auth, realtime, and admin paths
- [ ] Capture defects, waivers, and deferred gaps
- [ ] Confirm rollback rehearsal and release checklist completion
- [ ] Program manager records final signoff evidence
