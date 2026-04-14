import type {
  AdminActivityEntry,
  ApiKey,
  ApiKeyView,
  Environment,
  Identity,
  Project,
  ProjectAccess,
  ProjectAccessEntry,
  ProjectAuthProvider,
  ProjectMemberView,
  ProjectMembership,
  ProjectRuntimeStatus,
  ServiceAccount,
  ServiceAccountKey,
  ServiceAccountWithKeys,
  Session,
  Team,
  TeamMemberView,
  TeamMembership,
  TeamMembershipView,
  User,
} from "./contracts.ts";
import { sql, type DbExecutor } from "./db.ts";

export type SessionWithUser = {
  session: Session;
  user: User;
};

type ProjectAccessRow = Project & {
  teamRole: ProjectAccess["teamRole"];
  projectRole: ProjectAccess["projectRole"];
  effectiveRole: ProjectAccess["effectiveRole"];
  inheritedFromTeamAdmin: boolean;
  canRead: boolean;
  canManageMembers: boolean;
  canManageAuth: boolean;
  canIssueKeys: boolean;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function mapProjectAccess(row: ProjectAccessRow): ProjectAccessEntry {
  return {
    project: {
      id: row.id,
      teamId: row.teamId,
      slug: row.slug,
      name: row.name,
      description: row.description,
      status: row.status,
      deletedAt: row.deletedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
    access: {
      teamId: row.teamId,
      projectId: row.id,
      teamRole: row.teamRole,
      projectRole: row.projectRole,
      effectiveRole: row.effectiveRole,
      inheritedFromTeamAdmin: row.inheritedFromTeamAdmin,
      canRead: row.canRead,
      canManageMembers: row.canManageMembers,
      canManageAuth: row.canManageAuth,
      canIssueKeys: row.canIssueKeys,
    },
  };
}

export async function countUsers(db: DbExecutor = sql) {
  const [row] = await db<{ total: number }[]>`
    select count(*)::int as total
    from users
    where status <> 'deleted'
  `;

  return row?.total ?? 0;
}

export async function getUserById(userId: string, db: DbExecutor = sql) {
  const [user] = await db<User[]>`
    select
      id,
      slug,
      display_name as "displayName",
      email,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from users
    where id = ${userId}
    limit 1
  `;

  return user ?? null;
}

export async function getUserByEmail(email: string, db: DbExecutor = sql) {
  const [user] = await db<User[]>`
    select
      id,
      slug,
      display_name as "displayName",
      email,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from users
    where email_normalized = ${normalizeEmail(email)}
    limit 1
  `;

  return user ?? null;
}

export async function insertUser(
  db: DbExecutor,
  input: {
    slug: string;
    displayName: string;
    email: string;
  },
) {
  const [user] = await db<User[]>`
    insert into users (slug, display_name, email)
    values (${input.slug}, ${input.displayName}, ${input.email})
    returning
      id,
      slug,
      display_name as "displayName",
      email,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return user;
}

export async function updateUserDisplayName(
  db: DbExecutor,
  userId: string,
  displayName: string,
) {
  const [user] = await db<User[]>`
    update users
    set display_name = ${displayName}
    where id = ${userId}
    returning
      id,
      slug,
      display_name as "displayName",
      email,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return user ?? null;
}

export async function ensureIdentity(
  db: DbExecutor,
  input: {
    userId: string;
    provider: string;
    subject: string;
    email: string | null;
    claims?: Record<string, unknown>;
  },
) {
  const [identity] = await db<Identity[]>`
    insert into identities (user_id, provider, subject, email, claims)
    values (
      ${input.userId},
      ${input.provider},
      ${input.subject},
      ${input.email},
      ${db.json((input.claims ?? {}) as never)}
    )
    on conflict (provider, subject)
    do update
    set
      email = excluded.email,
      claims = excluded.claims,
      status = 'active',
      deleted_at = null
    returning
      id,
      user_id as "userId",
      provider,
      subject,
      email,
      claims,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return identity;
}

export async function insertTeam(
  db: DbExecutor,
  input: {
    slug: string;
    name: string;
  },
) {
  const [team] = await db<Team[]>`
    insert into teams (slug, name)
    values (${input.slug}, ${input.name})
    returning
      id,
      slug,
      name,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return team;
}

export async function getTeamMembership(
  teamId: string,
  userId: string,
  db: DbExecutor = sql,
) {
  const [membership] = await db<TeamMembership[]>`
    select
      id,
      team_id as "teamId",
      user_id as "userId",
      role,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
    from team_memberships
    where team_id = ${teamId}
      and user_id = ${userId}
    limit 1
  `;

  return membership ?? null;
}

export async function upsertTeamMembership(
  db: DbExecutor,
  input: {
    teamId: string;
    userId: string;
    role: TeamMembership["role"];
    status?: TeamMembership["status"];
  },
) {
  const [membership] = await db<TeamMembership[]>`
    insert into team_memberships (team_id, user_id, role, status)
    values (${input.teamId}, ${input.userId}, ${input.role}, ${input.status ?? "active"})
    on conflict (team_id, user_id)
    do update
    set
      role = case
        when team_memberships.role in ('owner', 'admin') then team_memberships.role
        else excluded.role
      end,
      status = 'active',
      updated_at = now()
    returning
      id,
      team_id as "teamId",
      user_id as "userId",
      role,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return membership;
}

export async function listTeamMembershipViewsForUser(
  userId: string,
  db: DbExecutor = sql,
) {
  return db<TeamMembershipView[]>`
    select
      json_build_object(
        'id', t.id,
        'slug', t.slug,
        'name', t.name,
        'status', t.status,
        'deletedAt', t.deleted_at,
        'createdAt', t.created_at,
        'updatedAt', t.updated_at
      ) as team,
      json_build_object(
        'id', tm.id,
        'teamId', tm.team_id,
        'userId', tm.user_id,
        'role', tm.role,
        'status', tm.status,
        'createdAt', tm.created_at,
        'updatedAt', tm.updated_at
      ) as membership
    from team_memberships tm
    join teams t on t.id = tm.team_id
    where tm.user_id = ${userId}
      and tm.status = 'active'
      and t.status = 'active'
    order by t.created_at asc
  `;
}

export async function insertProject(
  db: DbExecutor,
  input: {
    teamId: string;
    slug: string;
    name: string;
    description?: string | null;
  },
) {
  const [project] = await db<Project[]>`
    insert into projects (team_id, slug, name, description)
    values (${input.teamId}, ${input.slug}, ${input.name}, ${input.description ?? null})
    returning
      id,
      team_id as "teamId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return project;
}

export async function getProjectById(projectId: string, db: DbExecutor = sql) {
  const [project] = await db<Project[]>`
    select
      id,
      team_id as "teamId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from projects
    where id = ${projectId}
    limit 1
  `;

  return project ?? null;
}

export async function getProjectMembership(
  projectId: string,
  userId: string,
  db: DbExecutor = sql,
) {
  const [membership] = await db<ProjectMembership[]>`
    select
      id,
      team_id as "teamId",
      project_id as "projectId",
      user_id as "userId",
      role,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
    from project_memberships
    where project_id = ${projectId}
      and user_id = ${userId}
    limit 1
  `;

  return membership ?? null;
}

export async function upsertProjectMembership(
  db: DbExecutor,
  input: {
    teamId: string;
    projectId: string;
    userId: string;
    role: ProjectMembership["role"];
    status?: ProjectMembership["status"];
  },
) {
  const [membership] = await db<ProjectMembership[]>`
    insert into project_memberships (team_id, project_id, user_id, role, status)
    values (
      ${input.teamId},
      ${input.projectId},
      ${input.userId},
      ${input.role},
      ${input.status ?? "active"}
    )
    on conflict (project_id, user_id)
    do update
    set
      role = excluded.role,
      status = excluded.status,
      updated_at = now()
    returning
      id,
      team_id as "teamId",
      project_id as "projectId",
      user_id as "userId",
      role,
      status,
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return membership;
}

export async function insertEnvironment(
  db: DbExecutor,
  input: {
    teamId: string;
    projectId: string;
    slug: string;
    name: string;
    kind: Environment["kind"];
    isProtected?: boolean;
  },
) {
  const [environment] = await db<Environment[]>`
    insert into environments (team_id, project_id, slug, name, kind, is_protected)
    values (
      ${input.teamId},
      ${input.projectId},
      ${input.slug},
      ${input.name},
      ${input.kind},
      ${input.isProtected ?? false}
    )
    returning
      id,
      team_id as "teamId",
      project_id as "projectId",
      slug,
      name,
      kind,
      status,
      is_protected as "isProtected",
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return environment;
}

export async function insertSession(
  db: DbExecutor,
  input: {
    userId: string;
    sessionTokenHash: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    expiresAt: string;
  },
) {
  const [session] = await db<Session[]>`
    insert into sessions (user_id, session_token_hash, ip_address, user_agent, expires_at)
    values (
      ${input.userId},
      ${input.sessionTokenHash},
      ${input.ipAddress ?? null},
      ${input.userAgent ?? null},
      ${input.expiresAt}
    )
    returning
      id,
      user_id as "userId",
      ip_address::text as "ipAddress",
      user_agent as "userAgent",
      expires_at as "expiresAt",
      revoked_at as "revokedAt",
      last_seen_at as "lastSeenAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return session;
}

export async function touchSessionLastSeen(sessionId: string, db: DbExecutor = sql) {
  await db`
    update sessions
    set last_seen_at = now()
    where id = ${sessionId}
      and revoked_at is null
  `;
}

export async function getSessionById(sessionId: string, db: DbExecutor = sql) {
  const [session] = await db<Session[]>`
    select
      id,
      user_id as "userId",
      ip_address::text as "ipAddress",
      user_agent as "userAgent",
      expires_at as "expiresAt",
      revoked_at as "revokedAt",
      last_seen_at as "lastSeenAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from sessions
    where id = ${sessionId}
    limit 1
  `;

  return session ?? null;
}

export async function getSessionByIdWithUser(sessionId: string, db: DbExecutor = sql) {
  const [row] = await db<
    Array<
      {
        sessionId: string;
        sessionUserId: string;
        ipAddress: string | null;
        userAgent: string | null;
        expiresAt: string;
        revokedAt: string | null;
        lastSeenAt: string | null;
        sessionCreatedAt: string;
        sessionUpdatedAt: string;
        userId: string;
        slug: string;
        displayName: string;
        email: string;
        status: User["status"];
        deletedAt: string | null;
        userCreatedAt: string;
        userUpdatedAt: string;
      }
    >
  >`
    select
      s.id as "sessionId",
      s.user_id as "sessionUserId",
      s.ip_address::text as "ipAddress",
      s.user_agent as "userAgent",
      s.expires_at as "expiresAt",
      s.revoked_at as "revokedAt",
      s.last_seen_at as "lastSeenAt",
      s.created_at as "sessionCreatedAt",
      s.updated_at as "sessionUpdatedAt",
      u.id as "userId",
      u.slug,
      u.display_name as "displayName",
      u.email,
      u.status,
      u.deleted_at as "deletedAt",
      u.created_at as "userCreatedAt",
      u.updated_at as "userUpdatedAt"
    from sessions s
    join users u on u.id = s.user_id
    where s.id = ${sessionId}
    limit 1
  `;

  if (!row) {
    return null;
  }

  return {
    session: {
      id: row.sessionId,
      userId: row.sessionUserId,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      lastSeenAt: row.lastSeenAt,
      createdAt: row.sessionCreatedAt,
      updatedAt: row.sessionUpdatedAt,
    },
    user: {
      id: row.userId,
      slug: row.slug,
      displayName: row.displayName,
      email: row.email,
      status: row.status,
      deletedAt: row.deletedAt,
      createdAt: row.userCreatedAt,
      updatedAt: row.userUpdatedAt,
    },
  };
}

export async function getSessionByTokenHash(
  sessionTokenHash: string,
  db: DbExecutor = sql,
) {
  const [row] = await db<
    Array<
      {
        sessionId: string;
        sessionUserId: string;
        ipAddress: string | null;
        userAgent: string | null;
        expiresAt: string;
        revokedAt: string | null;
        lastSeenAt: string | null;
        sessionCreatedAt: string;
        sessionUpdatedAt: string;
        userId: string;
        slug: string;
        displayName: string;
        email: string;
        status: User["status"];
        deletedAt: string | null;
        userCreatedAt: string;
        userUpdatedAt: string;
      }
    >
  >`
    select
      s.id as "sessionId",
      s.user_id as "sessionUserId",
      s.ip_address::text as "ipAddress",
      s.user_agent as "userAgent",
      s.expires_at as "expiresAt",
      s.revoked_at as "revokedAt",
      s.last_seen_at as "lastSeenAt",
      s.created_at as "sessionCreatedAt",
      s.updated_at as "sessionUpdatedAt",
      u.id as "userId",
      u.slug,
      u.display_name as "displayName",
      u.email,
      u.status,
      u.deleted_at as "deletedAt",
      u.created_at as "userCreatedAt",
      u.updated_at as "userUpdatedAt"
    from sessions s
    join users u on u.id = s.user_id
    where s.session_token_hash = ${sessionTokenHash}
      and s.revoked_at is null
      and s.expires_at > now()
      and u.status = 'active'
    limit 1
  `;

  if (!row) {
    return null;
  }

  return {
    session: {
      id: row.sessionId,
      userId: row.sessionUserId,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      lastSeenAt: row.lastSeenAt,
      createdAt: row.sessionCreatedAt,
      updatedAt: row.sessionUpdatedAt,
    },
    user: {
      id: row.userId,
      slug: row.slug,
      displayName: row.displayName,
      email: row.email,
      status: row.status,
      deletedAt: row.deletedAt,
      createdAt: row.userCreatedAt,
      updatedAt: row.userUpdatedAt,
    },
  };
}

export async function revokeSession(
  db: DbExecutor,
  sessionId: string,
) {
  const [session] = await db<Session[]>`
    update sessions
    set revoked_at = coalesce(revoked_at, now())
    where id = ${sessionId}
    returning
      id,
      user_id as "userId",
      ip_address::text as "ipAddress",
      user_agent as "userAgent",
      expires_at as "expiresAt",
      revoked_at as "revokedAt",
      last_seen_at as "lastSeenAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return session ?? null;
}

async function selectProjectAccessRows(
  userId: string,
  db: DbExecutor,
  projectId?: string,
) {
  if (projectId) {
    return db<ProjectAccessRow[]>`
      select
        p.id,
        p.team_id as "teamId",
        p.slug,
        p.name,
        p.description,
        p.status,
        p.deleted_at as "deletedAt",
        p.created_at as "createdAt",
        p.updated_at as "updatedAt",
        tm.role as "teamRole",
        pm.role as "projectRole",
        (pm.id is null and tm.role in ('owner', 'admin')) as "inheritedFromTeamAdmin",
        case
          when tm.role in ('owner', 'admin') then 'owner'
          when pm.role = 'owner' then 'owner'
          when pm.role = 'maintainer' then 'maintainer'
          when pm.role = 'developer' then 'developer'
          when pm.role = 'viewer' then 'viewer'
          else null
        end as "effectiveRole",
        true as "canRead",
        (tm.role in ('owner', 'admin') or pm.role = 'owner') as "canManageMembers",
        (tm.role in ('owner', 'admin') or pm.role = 'owner') as "canManageAuth",
        (tm.role in ('owner', 'admin') or pm.role in ('owner', 'maintainer')) as "canIssueKeys"
      from projects p
      join team_memberships tm
        on tm.team_id = p.team_id
       and tm.user_id = ${userId}
       and tm.status = 'active'
      left join project_memberships pm
        on pm.project_id = p.id
       and pm.user_id = ${userId}
       and pm.status = 'active'
      where p.id = ${projectId}
        and p.status = 'active'
        and (tm.role in ('owner', 'admin') or pm.id is not null)
      limit 1
    `;
  }

  return db<ProjectAccessRow[]>`
    select
      p.id,
      p.team_id as "teamId",
      p.slug,
      p.name,
      p.description,
      p.status,
      p.deleted_at as "deletedAt",
      p.created_at as "createdAt",
      p.updated_at as "updatedAt",
      tm.role as "teamRole",
      pm.role as "projectRole",
      (pm.id is null and tm.role in ('owner', 'admin')) as "inheritedFromTeamAdmin",
      case
        when tm.role in ('owner', 'admin') then 'owner'
        when pm.role = 'owner' then 'owner'
        when pm.role = 'maintainer' then 'maintainer'
        when pm.role = 'developer' then 'developer'
        when pm.role = 'viewer' then 'viewer'
        else null
      end as "effectiveRole",
      true as "canRead",
      (tm.role in ('owner', 'admin') or pm.role = 'owner') as "canManageMembers",
      (tm.role in ('owner', 'admin') or pm.role = 'owner') as "canManageAuth",
      (tm.role in ('owner', 'admin') or pm.role in ('owner', 'maintainer')) as "canIssueKeys"
    from projects p
    join team_memberships tm
      on tm.team_id = p.team_id
     and tm.user_id = ${userId}
     and tm.status = 'active'
    left join project_memberships pm
      on pm.project_id = p.id
     and pm.user_id = ${userId}
     and pm.status = 'active'
    where p.status = 'active'
      and (tm.role in ('owner', 'admin') or pm.id is not null)
    order by p.created_at asc
  `;
}

export async function listAccessibleProjectsForUser(
  userId: string,
  db: DbExecutor = sql,
) {
  const rows = await selectProjectAccessRows(userId, db);
  return rows.map(mapProjectAccess);
}

export async function getProjectAccessForUser(
  userId: string,
  projectId: string,
  db: DbExecutor = sql,
) {
  const rows = await selectProjectAccessRows(userId, db, projectId);
  const row = rows[0];
  return row ? mapProjectAccess(row) : null;
}

export async function listProjectAuthProviders(
  projectId: string,
  db: DbExecutor = sql,
) {
  return db<ProjectAuthProvider[]>`
    select
      id,
      team_id as "teamId",
      project_id as "projectId",
      provider,
      status,
      config,
      created_at as "createdAt",
      updated_at as "updatedAt"
    from project_auth_providers
    where project_id = ${projectId}
      and status <> 'deleted'
    order by provider asc
  `;
}

export async function upsertProjectAuthProvider(
  db: DbExecutor,
  input: {
    teamId: string;
    projectId: string;
    provider: string;
    status: ProjectAuthProvider["status"];
    config: Record<string, unknown>;
  },
) {
  const [provider] = await db<ProjectAuthProvider[]>`
    insert into project_auth_providers (team_id, project_id, provider, status, config)
    values (
      ${input.teamId},
      ${input.projectId},
      ${input.provider},
      ${input.status},
      ${db.json(input.config as never)}
    )
    on conflict (project_id, provider)
    do update
    set
      status = excluded.status,
      config = excluded.config,
      updated_at = now()
    returning
      id,
      team_id as "teamId",
      project_id as "projectId",
      provider,
      status,
      config,
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return provider;
}

export async function insertApiKey(
  db: DbExecutor,
  input: {
    teamId: string;
    projectId: string;
    userId: string | null;
    name: string;
    keyPrefix: string;
    secretHash: string;
    scopes: string[];
    expiresAt?: string | null;
  },
) {
  const [apiKey] = await db<ApiKey[]>`
    insert into api_keys (team_id, project_id, user_id, name, key_prefix, secret_hash, scopes, expires_at)
    values (
      ${input.teamId},
      ${input.projectId},
      ${input.userId},
      ${input.name},
      ${input.keyPrefix},
      ${input.secretHash},
      ${db.json(input.scopes as never)},
      ${input.expiresAt ?? null}
    )
    returning
      id,
      team_id as "teamId",
      project_id as "projectId",
      user_id as "userId",
      name,
      key_prefix as "keyPrefix",
      scopes,
      expires_at as "expiresAt",
      revoked_at as "revokedAt",
      last_used_at as "lastUsedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return apiKey;
}

export async function insertServiceAccount(
  db: DbExecutor,
  input: {
    teamId: string;
    projectId: string;
    slug: string;
    name: string;
    description?: string | null;
  },
) {
  const [serviceAccount] = await db<ServiceAccount[]>`
    insert into service_accounts (team_id, project_id, slug, name, description)
    values (
      ${input.teamId},
      ${input.projectId},
      ${input.slug},
      ${input.name},
      ${input.description ?? null}
    )
    returning
      id,
      team_id as "teamId",
      project_id as "projectId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return serviceAccount;
}

export async function insertServiceAccountKey(
  db: DbExecutor,
  input: {
    serviceAccountId: string;
    keyPrefix: string;
    secretHash: string;
    scopes: string[];
    expiresAt?: string | null;
  },
) {
  const [key] = await db<ServiceAccountKey[]>`
    insert into service_account_keys (service_account_id, key_prefix, secret_hash, scopes, expires_at)
    values (
      ${input.serviceAccountId},
      ${input.keyPrefix},
      ${input.secretHash},
      ${db.json(input.scopes as never)},
      ${input.expiresAt ?? null}
    )
    returning
      id,
      service_account_id as "serviceAccountId",
      key_prefix as "keyPrefix",
      scopes,
      expires_at as "expiresAt",
      revoked_at as "revokedAt",
      last_used_at as "lastUsedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return key;
}
export async function getProjectByTeamAndSlug(
  teamId: string,
  slug: string,
  db: DbExecutor = sql,
) {
  const [project] = await db<Project[]>`
    select
      id,
      team_id as "teamId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from projects
    where team_id = ${teamId}
      and slug = ${slug}
    limit 1
  `;

  return project ?? null;
}

export async function updateProjectMetadata(
  db: DbExecutor,
  input: {
    projectId: string;
    name: string;
    description?: string | null;
  },
) {
  const [project] = await db<Project[]>`
    update projects
    set
      name = ${input.name},
      description = ${input.description ?? null}
    where id = ${input.projectId}
    returning
      id,
      team_id as "teamId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  return project ?? null;
}

export async function setProjectLifecycleState(
  db: DbExecutor,
  input: {
    projectId: string;
    status: Extract<Project["status"], "archived" | "deleted">;
  },
) {
  const [project] = await db<Project[]>`
    update projects
    set
      status = ${input.status},
      deleted_at = case
        when ${input.status} = 'deleted' then coalesce(deleted_at, now())
        else deleted_at
      end
    where id = ${input.projectId}
    returning
      id,
      team_id as "teamId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
  `;

  if (!project) {
    return null;
  }

  await db`
    update environments
    set
      status = case
        when ${input.status} = 'deleted' then 'deleted'
        else 'archived'
      end,
      deleted_at = case
        when ${input.status} = 'deleted' then coalesce(deleted_at, now())
        else deleted_at
      end
    where project_id = ${input.projectId}
      and status <> 'deleted'
  `;

  return project;
}

export async function listTeamMemberViews(
  teamId: string,
  db: DbExecutor = sql,
) {
  const rows = await db<
    Array<
      TeamMembership & {
        slug: string;
        displayName: string;
        email: string;
        userStatus: User["status"];
        userDeletedAt: string | null;
        userCreatedAt: string;
        userUpdatedAt: string;
      }
    >
  >`
    select
      tm.id,
      tm.team_id as "teamId",
      tm.user_id as "userId",
      tm.role,
      tm.status,
      tm.created_at as "createdAt",
      tm.updated_at as "updatedAt",
      u.slug,
      u.display_name as "displayName",
      u.email,
      u.status as "userStatus",
      u.deleted_at as "userDeletedAt",
      u.created_at as "userCreatedAt",
      u.updated_at as "userUpdatedAt"
    from team_memberships tm
    join users u on u.id = tm.user_id
    where tm.team_id = ${teamId}
      and tm.status = 'active'
      and u.status = 'active'
    order by
      case tm.role
        when 'owner' then 0
        when 'admin' then 1
        when 'member' then 2
        else 3
      end,
      u.display_name asc
  `;

  return rows.map((row) => ({
    membership: {
      id: row.id,
      teamId: row.teamId,
      userId: row.userId,
      role: row.role,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
    user: {
      id: row.userId,
      slug: row.slug,
      displayName: row.displayName,
      email: row.email,
      status: row.userStatus,
      deletedAt: row.userDeletedAt,
      createdAt: row.userCreatedAt,
      updatedAt: row.userUpdatedAt,
    },
  })) satisfies TeamMemberView[];
}

export async function listProjectMemberViews(
  projectId: string,
  db: DbExecutor = sql,
) {
  const rows = await db<
    Array<
      ProjectMembership & {
        slug: string;
        displayName: string;
        email: string;
        userStatus: User["status"];
        userDeletedAt: string | null;
        userCreatedAt: string;
        userUpdatedAt: string;
        teamMembershipId: string | null;
        teamMembershipRole: TeamMembership["role"] | null;
        teamMembershipStatus: TeamMembership["status"] | null;
        teamMembershipCreatedAt: string | null;
        teamMembershipUpdatedAt: string | null;
      }
    >
  >`
    select
      pm.id,
      pm.team_id as "teamId",
      pm.project_id as "projectId",
      pm.user_id as "userId",
      pm.role,
      pm.status,
      pm.created_at as "createdAt",
      pm.updated_at as "updatedAt",
      u.slug,
      u.display_name as "displayName",
      u.email,
      u.status as "userStatus",
      u.deleted_at as "userDeletedAt",
      u.created_at as "userCreatedAt",
      u.updated_at as "userUpdatedAt",
      tm.id as "teamMembershipId",
      tm.role as "teamMembershipRole",
      tm.status as "teamMembershipStatus",
      tm.created_at as "teamMembershipCreatedAt",
      tm.updated_at as "teamMembershipUpdatedAt"
    from project_memberships pm
    join users u on u.id = pm.user_id
    left join team_memberships tm
      on tm.team_id = pm.team_id
     and tm.user_id = pm.user_id
    where pm.project_id = ${projectId}
      and pm.status = 'active'
      and u.status = 'active'
    order by
      case pm.role
        when 'owner' then 0
        when 'maintainer' then 1
        when 'developer' then 2
        else 3
      end,
      u.display_name asc
  `;

  return rows.map((row) => ({
    membership: {
      id: row.id,
      teamId: row.teamId,
      projectId: row.projectId,
      userId: row.userId,
      role: row.role,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
    user: {
      id: row.userId,
      slug: row.slug,
      displayName: row.displayName,
      email: row.email,
      status: row.userStatus,
      deletedAt: row.userDeletedAt,
      createdAt: row.userCreatedAt,
      updatedAt: row.userUpdatedAt,
    },
    teamMembership: row.teamMembershipId
      ? {
          id: row.teamMembershipId,
          teamId: row.teamId,
          userId: row.userId,
          role: row.teamMembershipRole!,
          status: row.teamMembershipStatus!,
          createdAt: row.teamMembershipCreatedAt!,
          updatedAt: row.teamMembershipUpdatedAt!,
        }
      : null,
  })) satisfies ProjectMemberView[];
}

export async function listProjectEnvironments(
  projectId: string,
  db: DbExecutor = sql,
) {
  return db<Environment[]>`
    select
      id,
      team_id as "teamId",
      project_id as "projectId",
      slug,
      name,
      kind,
      status,
      is_protected as "isProtected",
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from environments
    where project_id = ${projectId}
      and status <> 'deleted'
    order by created_at asc
  `;
}

export async function listProjectApiKeyViews(
  projectId: string,
  db: DbExecutor = sql,
) {
  const rows = await db<
    Array<
      ApiKey & {
        issuedBySlug: string | null;
        issuedByDisplayName: string | null;
        issuedByEmail: string | null;
        issuedByStatus: User["status"] | null;
        issuedByDeletedAt: string | null;
        issuedByCreatedAt: string | null;
        issuedByUpdatedAt: string | null;
      }
    >
  >`
    select
      ak.id,
      ak.team_id as "teamId",
      ak.project_id as "projectId",
      ak.user_id as "userId",
      ak.name,
      ak.key_prefix as "keyPrefix",
      ak.scopes,
      ak.expires_at as "expiresAt",
      ak.revoked_at as "revokedAt",
      ak.last_used_at as "lastUsedAt",
      ak.created_at as "createdAt",
      ak.updated_at as "updatedAt",
      u.slug as "issuedBySlug",
      u.display_name as "issuedByDisplayName",
      u.email as "issuedByEmail",
      u.status as "issuedByStatus",
      u.deleted_at as "issuedByDeletedAt",
      u.created_at as "issuedByCreatedAt",
      u.updated_at as "issuedByUpdatedAt"
    from api_keys ak
    left join users u on u.id = ak.user_id
    where ak.project_id = ${projectId}
    order by ak.created_at desc
  `;

  return rows.map((row) => ({
    apiKey: {
      id: row.id,
      teamId: row.teamId,
      projectId: row.projectId,
      userId: row.userId,
      name: row.name,
      keyPrefix: row.keyPrefix,
      scopes: row.scopes,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      lastUsedAt: row.lastUsedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    },
    issuedBy: row.issuedBySlug
      ? {
          id: row.userId!,
          slug: row.issuedBySlug,
          displayName: row.issuedByDisplayName!,
          email: row.issuedByEmail!,
          status: row.issuedByStatus!,
          deletedAt: row.issuedByDeletedAt,
          createdAt: row.issuedByCreatedAt!,
          updatedAt: row.issuedByUpdatedAt!,
        }
      : null,
  })) satisfies ApiKeyView[];
}

export async function listProjectServiceAccountViews(
  projectId: string,
  db: DbExecutor = sql,
) {
  const serviceAccounts = await db<ServiceAccount[]>`
    select
      id,
      team_id as "teamId",
      project_id as "projectId",
      slug,
      name,
      description,
      status,
      deleted_at as "deletedAt",
      created_at as "createdAt",
      updated_at as "updatedAt"
    from service_accounts
    where project_id = ${projectId}
      and status <> 'deleted'
    order by created_at desc
  `;

  const keys = await db<ServiceAccountKey[]>`
    select
      sak.id,
      sak.service_account_id as "serviceAccountId",
      sak.key_prefix as "keyPrefix",
      sak.scopes,
      sak.expires_at as "expiresAt",
      sak.revoked_at as "revokedAt",
      sak.last_used_at as "lastUsedAt",
      sak.created_at as "createdAt",
      sak.updated_at as "updatedAt"
    from service_account_keys sak
    join service_accounts sa on sa.id = sak.service_account_id
    where sa.project_id = ${projectId}
      and sa.status <> 'deleted'
    order by sak.created_at desc
  `;

  const keysByServiceAccountId = new Map<string, ServiceAccountKey[]>();

  for (const key of keys) {
    const existing = keysByServiceAccountId.get(key.serviceAccountId) ?? [];
    existing.push(key);
    keysByServiceAccountId.set(key.serviceAccountId, existing);
  }

  return serviceAccounts.map((serviceAccount) => ({
    serviceAccount,
    keys: keysByServiceAccountId.get(serviceAccount.id) ?? [],
  })) satisfies ServiceAccountWithKeys[];
}

export async function listProjectActivity(
  projectId: string,
  limit = 20,
  db: DbExecutor = sql,
) {
  const rows = await db<
    Array<
      Pick<AdminActivityEntry, "id" | "changeId" | "action" | "resourceType" | "resourceId" | "outcome" | "details" | "createdAt"> & {
        actorType: AdminActivityEntry["actor"]["type"];
        actorUserId: string | null;
        actorUserSlug: string | null;
        actorUserDisplayName: string | null;
        actorUserEmail: string | null;
        actorUserStatus: User["status"] | null;
        actorUserDeletedAt: string | null;
        actorUserCreatedAt: string | null;
        actorUserUpdatedAt: string | null;
      }
    >
  >`
    select
      ar.id,
      ar.change_id as "changeId",
      ar.action,
      ar.resource_type as "resourceType",
      ar.resource_id as "resourceId",
      ar.outcome,
      ar.details,
      ar.created_at as "createdAt",
      ar.actor_type as "actorType",
      u.id as "actorUserId",
      u.slug as "actorUserSlug",
      u.display_name as "actorUserDisplayName",
      u.email as "actorUserEmail",
      u.status as "actorUserStatus",
      u.deleted_at as "actorUserDeletedAt",
      u.created_at as "actorUserCreatedAt",
      u.updated_at as "actorUserUpdatedAt"
    from audit_records ar
    left join users u on u.id = ar.actor_user_id
    where ar.project_id = ${projectId}
    order by ar.created_at desc
    limit ${limit}
  `;

  return rows.map((row) => ({
    id: row.id,
    changeId: row.changeId,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    outcome: row.outcome,
    details: row.details,
    createdAt: row.createdAt,
    actor: {
      type: row.actorType,
      user: row.actorUserId
        ? {
            id: row.actorUserId,
            slug: row.actorUserSlug!,
            displayName: row.actorUserDisplayName!,
            email: row.actorUserEmail!,
            status: row.actorUserStatus!,
            deletedAt: row.actorUserDeletedAt,
            createdAt: row.actorUserCreatedAt!,
            updatedAt: row.actorUserUpdatedAt!,
          }
        : null,
      label: row.actorUserDisplayName ?? row.actorType,
    },
  })) satisfies AdminActivityEntry[];
}

export async function getProjectRuntimeStatus(
  projectId: string,
  db: DbExecutor = sql,
) {
  const [changeSummary] = await db<
    Array<{
      serverWatermark: number;
      lastProjectChangeAt: string | null;
    }>
  >`
    select
      coalesce(max(change_id), 0)::int as "serverWatermark",
      max(created_at) as "lastProjectChangeAt"
    from change_log
    where project_id = ${projectId}
  `;

  const [environmentSummary] = await db<
    Array<{
      environmentCount: number;
      protectedEnvironmentCount: number;
    }>
  >`
    select
      count(*) filter (where status <> 'deleted')::int as "environmentCount",
      count(*) filter (where status <> 'deleted' and is_protected)::int as "protectedEnvironmentCount"
    from environments
    where project_id = ${projectId}
  `;

  const [sessionSummary] = await db<Array<{ activeMemberSessionCount: number }>>`
    select count(*)::int as "activeMemberSessionCount"
    from sessions s
    where s.revoked_at is null
      and s.expires_at > now()
      and s.user_id in (
        select tm.user_id
        from projects p
        join team_memberships tm on tm.team_id = p.team_id
        where p.id = ${projectId}
          and tm.status = 'active'
          and tm.role in ('owner', 'admin')
        union
        select pm.user_id
        from project_memberships pm
        where pm.project_id = ${projectId}
          and pm.status = 'active'
      )
  `;

  return {
    health: "ok",
    serverWatermark: changeSummary?.serverWatermark ?? 0,
    lastProjectChangeAt: changeSummary?.lastProjectChangeAt ?? null,
    environmentCount: environmentSummary?.environmentCount ?? 0,
    protectedEnvironmentCount: environmentSummary?.protectedEnvironmentCount ?? 0,
    activeMemberSessionCount: sessionSummary?.activeMemberSessionCount ?? 0,
  } satisfies ProjectRuntimeStatus;
}
