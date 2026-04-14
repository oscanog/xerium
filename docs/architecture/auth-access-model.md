| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, architect, security reviewer | Current | 2026-04-14 | `src/runtime/auth-functions.ts`, `src/server.ts` |

# Auth And Access Model

Phase 4 defines current identity, session, project-access, and admin-change contract for XERIUM.

## Current Scope

- `Current`: team remains tenant boundary
- `Current`: project lives inside team, environment lives inside project
- `Current`: dev sign-in issues hashed bearer session tokens
- `Current`: project roles gate membership admin, auth-provider admin, and key issuance
- `Current`: API keys and service-account keys are issued with hashed-secret storage
- `Current`: auth-provider changes require explicit review evidence
- `Current`: auth and admin mutations append change-log plus audit records
- `Current`: Phase 5 control-plane GUI consumes this auth and permission model
- `Planned`: request authentication by API key and service-account key
- `Planned`: invite workflow, key rotation, provider-secret escrow, and non-dev identity providers

## Hierarchy

1. `user`: person or operator identity root
2. `team`: tenant boundary
3. `project`: product boundary inside team
4. `environment`: runtime boundary inside project

Current bootstrap path creates:

- one owner user
- one owner team membership
- one owner project membership
- `development` and `production` environments

## Principals

| Principal | Current Use | Storage |
| --- | --- | --- |
| `user` | human identity record | `users`, `identities` |
| `session` | current request auth for app/admin APIs | `sessions` with hashed token |
| `api_key` | issued for project automation, request auth deferred | `api_keys` with hashed secret |
| `service_account` | issued for workload identity, request auth deferred | `service_accounts`, `service_account_keys` |

## Role Model

Team roles:

- `owner`: full tenant and project authority
- `admin`: full project admin authority inside team
- `member`: no implicit project access
- `viewer`: no implicit project access

Project roles:

- `owner`: manage membership and auth config
- `maintainer`: issue project keys and service accounts
- `developer`: read project and work within developer-scoped flows later
- `viewer`: read project only

## Effective Permission Matrix

| Capability | Team Owner/Admin | Project Owner | Project Maintainer | Project Developer | Project Viewer |
| --- | --- | --- | --- | --- | --- |
| Read project | Yes | Yes | Yes | Yes | Yes |
| Manage project members | Yes | Yes | No | No | No |
| Manage auth providers | Yes | Yes | No | No | No |
| Issue API keys | Yes | Yes | Yes | No | No |
| Issue service-account keys | Yes | Yes | Yes | No | No |
| Revoke another member session | Yes | Yes | No | No | No |

Team `member` or `viewer` gets no project access unless explicit project membership exists.

## Session And Token Model

Current bearer session flow:

1. Client calls `POST /api/setup/bootstrap` for first-owner setup, or `POST /api/auth/dev/sign-in` for later sign-in.
2. Server creates opaque session token and stores only SHA-256 hash in `sessions`.
3. Client sends `Authorization: Bearer <token>`.
4. Server resolves active session, user, and actor context before protected route runs.
5. Revoked or expired sessions fail closed.

Current key model:

- API keys and service-account keys are generated once and returned once
- only key prefix plus secret hash are stored
- raw secrets are never written to database or docs

## Dangerous Auth Change Gate

Current dangerous path:

- `POST /api/projects/:projectId/auth-providers`

Required input:

- `reviewed: true`
- non-empty `policyNote`

This keeps auth-provider mutation explicit, reviewable, and auditable even before formal policy engine work lands.

## Audit And Change Events

Current mutation families append both change and audit evidence:

- `auth.session.created`
- `auth.session.revoked`
- `admin.project_member.upserted`
- `admin.project_member.role_changed`
- `auth.provider.upserted`
- `auth.api_key.created`
- `auth.service_account.created`

Audit action names are separate from event names and track human-intent operations such as:

- `bootstrap.setup`
- `auth.sign_in.dev`
- `project.members.upsert`
- `project.members.set_role`
- `project.auth_provider.upsert`
- `project.api_key.create`
- `project.service_account.create`

## Current Route Surface

Public:

- `POST /api/setup/bootstrap`
- `POST /api/auth/dev/sign-in`

Protected by bearer session:

- `GET /api/auth/me`
- `GET /api/projects/:projectId`
- `POST /api/projects/:projectId/memberships`
- `PATCH /api/projects/:projectId/memberships/:userId`
- `POST /api/auth/sessions/revoke`
- `POST /api/projects/:projectId/auth-providers`
- `POST /api/projects/:projectId/api-keys`
- `POST /api/projects/:projectId/service-accounts`

## Deferred Items

- API-key request auth
- service-account request auth
- invitation and approval lifecycle
- provider-secret storage and rotation
- step-up auth for very high-risk admin actions


## Read Next

- [Security overview](../security/overview.md)
- [Data model](./data-model.md)
- [Transaction contract](./transaction-contract.md)
