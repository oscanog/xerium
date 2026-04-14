| Audience | Status | Last Reviewed | Source of Truth |
| --- | --- | --- | --- |
| Builder, frontend, auth reviewer | Current | 2026-04-14 | `src/control-plane.ts`, `src/server.ts`, `src/runtime/auth-functions.ts` |

# Control Plane Admin Console

Phase 5 adds a server-rendered control plane for project administration on top of the Phase 4 auth and permission contract.

## Current Scope

- browser session cookie backed by the existing bearer-session model
- control-plane landing flow at `/app`
- project shell at `/app/projects/:projectId`
- project create, rename, archive, and delete flows
- tenant roster and project membership management
- auth-provider configuration with explicit review evidence
- API-key and service-account issuance views
- runtime status and recent admin activity views

## Route Model

HTML control-plane routes:

- `GET /app`
- `GET /app/projects/:projectId`
- `POST /app/bootstrap`
- `POST /app/sign-in`
- `POST /app/logout`
- `POST /app/projects/create`
- `POST /app/projects/:projectId/settings`
- `POST /app/projects/:projectId/archive`
- `POST /app/projects/:projectId/delete`
- `POST /app/projects/:projectId/members`
- `POST /app/projects/:projectId/members/:userId/role`
- `POST /app/projects/:projectId/providers`
- `POST /app/projects/:projectId/api-keys`
- `POST /app/projects/:projectId/service-accounts`

JSON admin routes:

- `GET /api/projects/:projectId/console`
- `POST /api/teams/:teamId/projects`
- `PATCH /api/projects/:projectId`
- `POST /api/projects/:projectId/lifecycle`

## Role Shaping

Current UI behavior follows the Phase 4 project-access flags:

- `canRead`: overview, runtime status, and activity feed
- `canManageMembers`: project settings, tenant roster, member add, and role changes
- `canManageAuth`: auth-provider configuration and provider metadata visibility
- `canIssueKeys`: API-key issuance plus service-account and key views

Viewer-level project members can load the shell, but privileged controls are hidden and privileged console query sections return empty arrays.

## Dangerous Actions

- auth-provider changes require `reviewed: true` plus a non-empty `policyNote`
- project archive requires a reason
- project delete requires a reason and exact slug confirmation in the browser flow
- project lifecycle, membership, auth, and key actions append both change-log and audit evidence

## Read Next

- [Auth and access model](./auth-access-model.md)
- [Realtime sync](./realtime-sync.md)