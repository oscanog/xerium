import type {
  ApiKey,
  Environment,
  Identity,
  Project,
  ProjectAccess,
  ProjectAccessEntry,
  ProjectAuthProvider,
  ProjectMembership,
  ServiceAccount,
  ServiceAccountKey,
  Session,
  Team,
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
