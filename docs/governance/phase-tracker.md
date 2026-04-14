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
| Phase 5. Control plane GUI and admin console | Complete | `xerium-control-plane-frontend-engineer` | control-plane shell, admin APIs, docs, and E2E coverage shipped and verified |
| Phase 6. SDK, CLI, and developer UX | Complete | `xerium-sdk-dx-engineer` | SDK, CLI, examples, troubleshooting, and end-to-end verification are aligned and accepted |
| Phase 7. Cloud operations and security hardening | In progress | `xerium-senior-devops` | deployment module, IAM model, DB recovery baseline, observability prep, and smoke prep shipped; local Terraform validate passed; live cloud validation still open |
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

Status: `Complete`

Prerequisites:

- Phase 4 complete

Required skills:

- `xerium-control-plane-frontend-engineer`
- `xerium-auth-identity-engineer`
- `xerium-realtime-backend-engineer`

Deliverables:

- [x] control-plane navigation shell
- [x] project create, rename, archive, and delete flows
- [x] tenant and membership management screens
- [x] auth configuration and provider management screens
- [x] runtime status, keys, and admin activity views
- [x] access gating for admin and project-level roles

Acceptance checks:

- admin GUI exposes project and auth logic safely
- sensitive actions are role-gated and auditable
- core project-management flows work end to end

Subtasks:

- [x] Define control-plane navigation and route model
- [x] Build project create, rename, archive, and delete flows
- [x] Build tenant, membership, and invite management flows
- [x] Build auth/provider configuration flows
- [x] Build runtime status, keys, and admin activity views
- [x] Add role-based gating and dangerous-action confirmation UX
- [x] Add end-to-end tests for core admin journeys across project and auth surfaces
- [x] Run Phase 5 verification commands and capture evidence on a workspace with readable dependencies

Implementation order:

1. Program manager marks Phase 5 active on the fixed Phase 4 auth and permission contract.
2. Control-plane frontend engineer ships the browser shell, navigation, and admin-screen layout without introducing a new frontend toolchain.
3. Auth identity engineer extends project lifecycle, membership, auth-provider, and browser-session integration around the existing permission model.
4. Realtime backend engineer adds control-plane query surfaces, project lifecycle mutations, runtime metrics, and admin activity views.
5. Program manager records verification evidence, resolves the workspace dependency-permission blocker, and closes Phase 5.

Program manager action list:

- [x] Mark Phase 5 active and preserve the Phase 4 auth contract as fixed input
- [x] Confirm the implementation uses explicit role gating plus dangerous-action confirmation UX
- [x] Record the server-rendered control-plane route model and admin API additions
- [x] Link implementation, docs, and end-to-end coverage artifacts
- [x] Record verification evidence from `bun run check`, `bun run test:control-plane`, and `bun run test`
- [x] Close Phase 5 only after dependency-permission blocker is cleared and verification is rerun

Accepted scope decisions:

- Phase 5 control plane is server-rendered at `/app` and `/app/projects/:projectId` instead of introducing a new frontend toolchain mid-phase
- browser session auth uses `xerium_session` cookie backed by the existing Phase 4 bearer-session model
- `GET /api/projects/:projectId/console`, `POST /api/teams/:teamId/projects`, `PATCH /api/projects/:projectId`, and `POST /api/projects/:projectId/lifecycle` are the current backend admin API slice for the console
- project rename updates name and description while keeping slug stable for route safety
- viewer-level project members can load the console shell, but privileged sections return empty arrays and hidden controls instead of sensitive data
- invite/add-member flow uses the current dev-user creation and reactivation path; full invitation lifecycle remains deferred

Deferred items:

- full invitation and approval lifecycle
- archive restore or unarchive flow in the control-plane UI
- session revoke surface inside the browser console
- API-key request auth
- service-account request auth

Evidence links:

- control-plane shell and HTML routes: `src/control-plane.ts`
- browser-session cookie and admin API integration: `src/server.ts`
- runtime queries and mutations: `src/runtime/auth-functions.ts`
- control-plane data helpers: `src/auth-db.ts`
- runtime function registration: `src/runtime/index.ts`
- shared contracts: `src/contracts.ts`
- control-plane architecture note: `docs/architecture/control-plane-admin-console.md`
- auth/access model update: `docs/architecture/auth-access-model.md`
- end-to-end coverage: `tests/phase5-control-plane-e2e.test.ts`
- cleanup support: `tests/helpers/auth-cleanup.ts`
- verification script wiring: `package.json`
- verification commands: `bun run check`, `bun run test:control-plane`, `bun run test`

PM closeout:

- implementation artifacts, docs, and end-to-end coverage files are present for the Phase 5 control-plane slice
- dependency access in this Windows workspace was remediated by replacing unreadable repo-local dependencies with a fresh `bun install --frozen-lockfile` under the current user
- verification passed with `bun run check`, `bun run test:control-plane`, and `bun run test`
- Phase 6 may start using the verified Phase 5 control-plane shell, admin APIs, and browser-session flows as required inputs

## Phase 6. SDK, CLI, And Developer UX

Status: `Complete`

Prerequisites:

- Phases 2-5 complete

Required skills:

- `xerium-sdk-dx-engineer`
- `xerium-realtime-backend-engineer`
- `xerium-qa-release-engineer`

Deliverables:

- [x] client SDK package structure
- [x] generated shared types and contract publishing flow
- [x] local dev CLI and project bootstrap commands
- [x] developer examples for queries, mutations, subscriptions, and auth flows
- [x] troubleshooting and upgrade guidance

Acceptance checks:

- developers can bootstrap a project with low ceremony
- generated types stay aligned with server contracts
- examples cover admin and app-developer paths

Subtasks:

- [x] Define client SDK package boundaries, public entrypoints, and versioning model
- [x] Define generated type publication flow from server contracts
- [x] Build SDK entrypoints for queries, mutations, subscriptions, and current auth flows
- [x] Build CLI bootstrap, local-dev, and project-link commands
- [x] Create examples for queries, mutations, subscriptions, and auth flows
- [x] Document upgrade, troubleshooting, and error-handling paths
- [x] Add integration tests for generated type parity
- [x] Add end-to-end developer bootstrap test from empty app to working project connection

Implementation order:

1. Program manager marks Phase 6 active on the verified outputs of Phases 2-5 and keeps those contracts fixed unless an approved compatibility change is recorded.
2. Program manager assigns the first execution task to `xerium-sdk-dx-engineer` to define the SDK package boundary, public entrypoints, versioning rules, and generated-type publication plan.
3. After PM review of that plan, `xerium-realtime-backend-engineer` fills any missing stable metadata needed for SDK generation and CLI project-linking without breaking Phase 2-5 behavior.
4. `xerium-qa-release-engineer` shapes generated-type parity checks and the developer bootstrap end-to-end path against the approved plan and metadata decisions.
5. `xerium-sdk-dx-engineer` implements the first package, CLI, examples, and docs slice on the approved plan and verified metadata.
6. Program manager records docs, examples, and verification evidence before Phase 7 handoff.

Execution task assignments:

- `Task 6.1 SDK boundary and generation plan` | owner skill: `xerium-sdk-dx-engineer` | dependencies: verified outputs of Phases 2-5 plus current contract sources in `src/contracts.ts`, `src/runtime/index.ts`, `src/server.ts`, and `src/control-plane.ts` | deliverable: approved package-boundary note naming artifact paths, public entrypoints, versioning rules, generated-type publication plan, and first CLI scope | acceptance check: PM approves the plan and it covers queries, mutations, subscriptions, and current session-auth flows without inventing unreviewed APIs
- `Task 6.2 Stable metadata for generation and project-link` | owner skill: `xerium-realtime-backend-engineer` | dependencies: approved `Task 6.1` plan | deliverable: stable metadata or narrow API contract additions needed for SDK generation and CLI project-linking | acceptance check: metadata is deterministic, documented, and preserves Phase 2-5 behavior
- `Task 6.3 DX verification plan` | owner skill: `xerium-qa-release-engineer` | dependencies: approved `Task 6.1` plan and `Task 6.2` decisions where needed | deliverable: concrete parity and developer-bootstrap E2E plan with named test files and verification commands | acceptance check: PM can map each Phase 6 deliverable to integration or end-to-end coverage before implementation closeout
- `Task 6.4 First SDK and CLI scaffold` | owner skill: `xerium-sdk-dx-engineer` | dependencies: approved `Task 6.1`, reviewed `Task 6.2` metadata baseline, and `Task 6.3` verification plan | deliverable: initial `src/sdk/`, `src/cli/`, and generated contract flow within the approved Phase 6 boundary | acceptance check: the first slice stays on reviewed JSON routes and `/ws`, excludes `/app` HTML automation plus API-key, service-account, and cloud flows, and passes `bun run check` and `bun run test`
- `Task 6.5 Examples, troubleshooting, and CLI verification hardening` | owner skill: `xerium-sdk-dx-engineer` | dependencies: verified `Task 6.4` scaffold and approved `Task 6.3` verification plan | deliverable: developer examples, troubleshooting and upgrade guidance, real CLI subprocess coverage, and explicit dev-sign-in E2E coverage inside the approved Phase 6 boundary | acceptance check: docs reference the current commands and surfaces, `tests/phase6-cli-e2e.test.ts` covers real CLI plus dev sign-in, and `bun run check` and `bun run test` stay green

Program manager action list:

- [x] Mark Phase 6 active on the verified outputs of Phases 2-5
- [x] Confirm Phase 6 uses the current runtime, auth, sync, and control-plane contracts as fixed inputs
- [x] Assign the first execution task to `xerium-sdk-dx-engineer` with explicit deliverable and acceptance check
- [x] Sequence follow-on runtime metadata and QA verification tasks after the SDK DX plan review
- [x] Review the SDK package-boundary, public-entrypoint, versioning, and generated-type publication proposal
- [x] Review CLI command surface and first-run developer flow
- [x] Authorize the first SDK and CLI implementation slice within the approved boundary
- [x] Review examples, docs, and verification evidence
- [x] Close Phase 6 only after SDK, CLI, docs, and tests align

Accepted scope decisions:

- Phase 6 starts with a design-first package-boundary and generation plan before SDK or CLI implementation expands.
- Phase 6 starts inside the current Bun and TypeScript repository; no monorepo split or separate package-publishing system is introduced mid-phase.
- generated client types derive from the shared contract layer in `src/contracts.ts` instead of hand-maintained duplicate interfaces
- the first CLI scope is local and developer-facing: bootstrap/setup, local-dev, and project-link; cloud deploy and environment promotion stay in Phase 7
- the first SDK surface targets queries, mutations, subscriptions, and current session-based auth flows built in Phases 4-5
- CLI flows must call the current reviewed HTTP and control-plane APIs; Phase 6 does not introduce privileged backdoor endpoints for DX convenience
- a public contract discovery endpoint is optional in Phase 6; static generation from repo contracts is acceptable if parity tests prove the generated types stay aligned
- `src/sdk-metadata.ts` is the reviewed machine-readable catalog for approved JSON and realtime client surfaces; generation should consume it instead of parsing server source text
- the first implementation slice is limited to reviewed JSON routes, `/ws` task subscriptions, and repo-local bootstrap, project-link, and local-dev flows; it does not automate `/app` HTML or add API-key, service-account, or cloud request flows

Deferred items:

- published package-registry automation and release channel management
- multi-language SDKs beyond the first TypeScript package
- offline cache, optimistic helper, and conflict-resolution helpers beyond the current runtime guarantees
- API-key and service-account request auth in the SDK surface
- interactive terminal UI or wizard-driven CLI flows
- cloud project or environment provisioning commands that belong to Phase 7

Evidence links:

- shared contracts input: `src/contracts.ts`
- runtime catalog input: `src/runtime/index.ts`
- auth and admin API inputs: `src/server.ts`, `src/runtime/auth-functions.ts`
- control-plane input: `src/control-plane.ts`
- reviewed client metadata: `src/sdk-metadata.ts`
- package boundary and generation plan: `docs/architecture/sdk-cli-boundary-plan.md`
- DX verification plan: `docs/operations/sdk-cli-verification-plan.md`
- developer onboarding baseline: `docs/developer/guide.md`
- SDK and CLI examples: `docs/developer/sdk-cli-examples.md`
- troubleshooting and upgrade guidance: `docs/developer/troubleshooting.md`
- SDK transport and entrypoints: `src/sdk/client.ts`, `src/sdk/auth.ts`, `src/sdk/projects.ts`, `src/sdk/tasks.ts`, `src/sdk/realtime.ts`, `src/sdk/index.ts`
- generated contract flow: `scripts/generate-sdk-contracts.ts`, `src/sdk/generated/contracts.ts`, `src/sdk/generated/operations.ts`
- CLI scaffold: `src/cli/config.ts`, `src/cli/commands/bootstrap.ts`, `src/cli/commands/project-link.ts`, `src/cli/commands/dev.ts`, `src/cli/index.ts`
- auth and control-plane architecture inputs: `docs/architecture/auth-access-model.md`, `docs/architecture/control-plane-admin-console.md`
- Phase 6 verification coverage: `tests/phase6-sdk-types.test.ts`, `tests/phase6-cli-e2e.test.ts`
- verification commands: `bun run generate:sdk`, `bun run check`, `bun run test`

PM closeout:

- Phase 6 started with verified prerequisites from Phases 2-5
- Task 6.1 is approved through the package-boundary note and generation plan
- Task 6.2 has a reviewed metadata baseline in `src/sdk-metadata.ts`
- Task 6.3 has a concrete verification plan in `docs/operations/sdk-cli-verification-plan.md`
- Task 6.4 delivered the first approved SDK and CLI scaffold in `src/sdk/`, `src/cli/`, and `scripts/generate-sdk-contracts.ts`
- Task 6.5 delivered developer examples, troubleshooting and upgrade guidance, real CLI subprocess coverage, and explicit dev-sign-in E2E coverage
- verification passed with `bun run generate:sdk`, `bun run check`, and `bun run test`, including `tests/phase6-sdk-types.test.ts` and `tests/phase6-cli-e2e.test.ts`
- Phase 6 closes with SDK, CLI, docs, and tests aligned

## Phase 7. Cloud Operations And Security Hardening

Status: `In progress`

Prerequisites:

- Phases 1-6 stable

Required skills:

- `xerium-senior-devops`
- `xerium-security-compliance-engineer`
- `xerium-senior-postgres-dba`

Deliverables:

- [x] cloud deployment modules and environment promotion path
- [x] secret, key, and IAM model
- [x] monitoring, logging, alerts, and cost dashboards baseline
- [x] backup, restore, and incident runbooks
- [ ] hardening checklist and security review signoff

Acceptance checks:

- cloud runtime can deploy and roll back safely
- observability covers runtime, database, auth, and admin surfaces
- security posture is documented and testable

Subtasks:

- [x] Build cloud deployment modules and environment promotion flow
- [x] Define secret, key, IAM, and workload identity model
- [x] Prepare monitoring, logging, traces, alerts, and cost dashboard baseline
- [x] Build backup, restore, and incident runbooks
- [ ] Validate security hardening checklist and signoff path
- [x] Prepare integration checks for deploy, migrate, rollback, and restore workflows
- [x] Prepare end-to-end environment smoke path for deployed project, auth, and admin surfaces

Implementation order:

1. Program manager activates Phase 7 on stable outputs of Phases 1-6 and freezes runtime, auth, sync, and SDK surface changes unless a reviewed operational compatibility note is recorded.
2. Program manager assigns the first execution task to `xerium-senior-devops` to establish cloud deployment modules, environment promotion path, and rollback boundary.
3. `xerium-security-compliance-engineer` defines the secret, IAM, workload identity, and admin-access model on the approved deployment baseline.
4. `xerium-senior-postgres-dba` defines backup, restore, migration safety, and pool sizing guidance against the approved cloud topology.
5. `xerium-senior-devops` and `xerium-security-compliance-engineer` add observability baseline, hardening checklist, and deploy-validation prep without claiming cloud apply success.
6. Program manager records deploy, rollback, restore, and environment-smoke evidence before Phase 8 handoff.

Execution task assignments:

- `Task 7.1 Cloud deployment baseline` | owner skill: `xerium-senior-devops` | dependencies: stable outputs of Phases 1-6 plus current local deployment inputs in `docker-compose.yml`, `.env.example`, `docs/getting-started-gcp.md`, `docs/operations/overview.md`, and `docs/security/overview.md` | deliverable: approved deployment modules and environment promotion path for runtime, database connectivity, networking, and rollback boundary | acceptance check: deploy and rollback path is documented, reproducible, and does not require changing reviewed runtime or auth contracts
- `Task 7.2 Secret, IAM, and workload identity model` | owner skill: `xerium-security-compliance-engineer` | dependencies: approved `Task 7.1` deployment baseline | deliverable: least-privilege model for runtime identities, CI access, secret storage, key rotation, and admin operations | acceptance check: secret flow avoids public sprawl, workload identity boundaries are documented, and rotation responsibilities are named
- `Task 7.3 Database safety and recovery model` | owner skill: `xerium-senior-postgres-dba` | dependencies: stable Phase 1 schema plus reviewed `Task 7.1` deployment baseline | deliverable: backup, restore, PITR, migration safety, and pool sizing guidance for cloud deployment | acceptance check: restore path, migration guardrails, and private database exposure boundaries are documented and testable
- `Task 7.4 Observability and hardening baseline prep` | owner skills: `xerium-senior-devops`, `xerium-security-compliance-engineer` | dependencies: approved `Task 7.1` and `Task 7.2` outputs | deliverable: observability baseline, alert ownership map, cost-dashboard guidance, and environment hardening checklist with signoff template | acceptance check: docs match approved cloud topology, owners are named, and no live deployment claim is made without evidence
- `Task 7.5 Deploy smoke and integration-check prep` | owner skills: `xerium-senior-devops`, `xerium-qa-release-engineer` | dependencies: approved `Task 7.1`, `Task 7.2`, and `Task 7.3` outputs | deliverable: rehearsable smoke command plus deploy or migrate or rollback or restore evidence checklist | acceptance check: operator can run one documented command against a deployed base URL without editing app code

Program manager action list:

- [x] Confirm stable prerequisite surface from completed Phases 1-6
- [x] Activate Phase 7 on the stable outputs of Phases 1-6
- [x] Assign the first execution task to `xerium-senior-devops` with explicit deliverable and acceptance check
- [x] Sequence security and database recovery tasks after the deployment baseline
- [x] Review deployment baseline, IAM model, and recovery evidence
- [x] Approve Task 7.4 and Task 7.5 prep scope without treating prep docs as live-cloud proof
- [ ] Close Phase 7 only after deploy, rollback, restore, and environment smoke checks align

Accepted scope decisions:

- Phase 7 starts with deployment baseline, IAM, observability, and recovery design before later optimization work.
- Phase 7 keeps the current Bun, Cloud Run, PgBouncer, and Cloud SQL platform shape; it does not reopen core runtime architecture.
- cloud deploy and environment-promotion commands belong here, not in Phase 6
- secret handling must use managed secret storage and least-privilege identities by default
- Phase 7 baseline now includes repo-native Docker image build, Terraform env roots for `dev`/`stage`/`prod`, runtime secret storage in Secret Manager, and Cloud SQL private-IP posture.
- production closeout still requires deployed validation for load balancer edge, monitoring, rollback execution, and smoke checks before Phase 8.
- Phase 7 now includes observability baseline, hardening checklist, and deployed-smoke prep as current artifacts; actual cloud apply evidence remains required.

Deferred items:

- multi-region failover or active-active topology
- automated package publishing or external distribution workflows
- cross-cloud deployment support beyond the approved GCP-native target

Evidence links:

- deployment baseline inputs: `docker-compose.yml`, `.env.example`, `docs/getting-started-gcp.md`
- runtime and rollback posture: `docs/operations/overview.md`
- security posture input: `docs/security/overview.md`
- phase tracker dependency source: `docs/governance/phase-tracker.md`
- build artifact input: `Dockerfile`
- Terraform baseline: `infra/terraform/README.md`, `infra/terraform/modules/xerium_single_tenant/`, `infra/terraform/environments/dev/`, `infra/terraform/environments/stage/`, `infra/terraform/environments/prod/`
- Terraform lock files: `infra/terraform/environments/dev/.terraform.lock.hcl`, `infra/terraform/environments/stage/.terraform.lock.hcl`, `infra/terraform/environments/prod/.terraform.lock.hcl`
- deployment baseline doc: `docs/operations/cloud-deployment-baseline.md`
- environment promotion doc: `docs/operations/environment-promotion.md`
- observability baseline doc: `docs/operations/observability-baseline.md`
- IAM and workload identity doc: `docs/security/iam-workload-identity.md`
- hardening checklist doc: `docs/security/hardening-checklist.md`
- DB safety and recovery doc: `docs/operations/database-safety-and-recovery.md`
- incident runbook: `docs/operations/incident-runbook.md`
- deploy validation doc: `docs/operations/deploy-validation.md`
- deployed smoke script: `scripts/deployed-smoke.ts`
- deployed smoke prep test: `tests/phase7-deployed-smoke.test.ts`

PM closeout:

- Phase 7 is active on stable Phases 1-6 outputs
- `Task 7.1` delivered repo-native Docker build path, Terraform deployment baseline, and promotion-path docs
- `Task 7.2` delivered least-privilege IAM, workload identity, and secret-handling baseline
- `Task 7.3` delivered DB safety, PITR, restore-threshold, and incident-runbook baseline
- `Task 7.4` delivered observability and hardening-prep docs without claiming applied cloud state
- `Task 7.5` delivered rehearsable deployed-smoke and validation-prep path
- local Terraform verification passed with `fmt` plus `validate` across `dev`, `stage`, and `prod`
- Phase 7 remains open because live-cloud alert routing, hardening signoff, deploy or rollback or restore execution, and deployed smoke evidence are still pending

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
