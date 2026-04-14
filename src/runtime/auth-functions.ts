import {
  addProjectMemberInputSchema,
  addProjectMemberOutputSchema,
  bootstrapSetupInputSchema,
  bootstrapSetupOutputSchema,
  createApiKeyInputSchema,
  createApiKeyOutputSchema,
  createProjectInputSchema,
  createProjectOutputSchema,
  createServiceAccountInputSchema,
  createServiceAccountOutputSchema,
  currentUserOutputSchema,
  devSignInInputSchema,
  devSignInOutputSchema,
  projectConsoleInputSchema,
  projectConsoleOutputSchema,
  projectDetailInputSchema,
  projectDetailOutputSchema,
  revokeSessionInputSchema,
  revokeSessionOutputSchema,
  setProjectLifecycleInputSchema,
  setProjectLifecycleOutputSchema,
  upsertProjectAuthProviderInputSchema,
  upsertProjectAuthProviderOutputSchema,
  updateProjectInputSchema,
  updateProjectOutputSchema,
  updateProjectMemberRoleInputSchema,
  updateProjectMemberRoleOutputSchema,
  type ProjectAccessEntry,
  type Session,
  type TeamMembership,
  type User,
} from "../contracts.ts";
import {
  countUsers,
  ensureIdentity,
  getProjectAccessForUser,
  getProjectByTeamAndSlug,
  getProjectMembership,
  getProjectRuntimeStatus,
  getSessionById,
  getSessionByIdWithUser,
  getTeamMembership,
  getUserByEmail,
  getUserById,
  insertApiKey,
  insertEnvironment,
  insertProject,
  insertServiceAccount,
  insertServiceAccountKey,
  insertSession,
  insertTeam,
  insertUser,
  listAccessibleProjectsForUser,
  listProjectActivity,
  listProjectApiKeyViews,
  listProjectAuthProviders,
  listProjectEnvironments,
  listProjectMemberViews,
  listProjectServiceAccountViews,
  listTeamMemberViews,
  listTeamMembershipViewsForUser,
  revokeSession,
  setProjectLifecycleState,
  updateProjectMetadata,
  updateUserDisplayName,
  upsertProjectAuthProvider,
  upsertProjectMembership,
  upsertTeamMembership,
} from "../auth-db.ts";
import {
  createKeyMaterial,
  createSessionToken,
  deriveUserSlug,
  hashSecret,
  slugifyText,
} from "../auth.ts";
import { RuntimeError } from "./errors.ts";
import { type RuntimeEngine, type RuntimeExecutionMeta } from "./engine.ts";

export const AUTH_BOOTSTRAP_MUTATION = "auth.bootstrap";
export const AUTH_DEV_SIGN_IN_MUTATION = "auth.devSignIn";
export const AUTH_CURRENT_USER_QUERY = "auth.currentUser";
export const PROJECT_GET_QUERY = "projects.getAccessible";
export const PROJECT_MEMBER_ADD_MUTATION = "projects.members.add";
export const PROJECT_MEMBER_SET_ROLE_MUTATION = "projects.members.setRole";
export const AUTH_SESSION_REVOKE_MUTATION = "auth.sessions.revoke";
export const PROJECT_CONSOLE_QUERY = "projects.console";
export const PROJECT_CREATE_MUTATION = "teams.projects.create";
export const PROJECT_UPDATE_MUTATION = "projects.update";
export const PROJECT_SET_LIFECYCLE_MUTATION = "projects.lifecycle.set";
export const PROJECT_AUTH_PROVIDER_UPSERT_MUTATION = "projects.authProviders.upsert";
export const PROJECT_API_KEY_CREATE_MUTATION = "projects.apiKeys.create";
export const PROJECT_SERVICE_ACCOUNT_CREATE_MUTATION = "projects.serviceAccounts.create";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function ensureActiveUser(user: User | null) {
  if (!user) {
    throw new RuntimeError("not_found", "User not found.", 404);
  }

  if (user.status !== "active") {
    throw new RuntimeError("forbidden", "User is not active.", 403);
  }

  return user;
}

async function resolveAuthenticatedSession(meta: RuntimeExecutionMeta) {
  if (meta.actor.type !== "session") {
    throw new RuntimeError("forbidden", "Session actor required.", 403);
  }

  if (!meta.actor.sessionId) {
    throw new RuntimeError("forbidden", "Session actor missing session id.", 403);
  }

  const session = await getSessionById(meta.actor.sessionId);

  if (!session || session.revokedAt || new Date(session.expiresAt) <= meta.now) {
    throw new RuntimeError("forbidden", "Valid session required.", 403);
  }

  const userId = meta.actor.userId ?? session.userId;
  const user = ensureActiveUser(await getUserById(userId));

  return {
    session,
    user,
    actor: {
      type: "session" as const,
      sessionId: session.id,
      userId: user.id,
      label: meta.actor.label,
    },
  };
}

async function buildCurrentUserState(user: User, session: Session) {
  return {
    user,
    session,
    teams: await listTeamMembershipViewsForUser(user.id),
    projects: await listAccessibleProjectsForUser(user.id),
  };
}

async function findOrCreateDevUser(
  input: {
    email: string;
    displayName?: string;
  },
  tx: Parameters<typeof insertUser>[0],
) {
  const normalizedEmail = normalizeEmail(input.email);
  const existingUser = await getUserByEmail(normalizedEmail, tx);

  if (existingUser && existingUser.status !== "active") {
    throw new RuntimeError("forbidden", "User is not active.", 403);
  }

  const user =
    existingUser ??
    (await insertUser(tx, {
      slug: deriveUserSlug(normalizedEmail, input.displayName),
      displayName: input.displayName ?? normalizedEmail.split("@")[0] ?? "User",
      email: normalizedEmail,
    }));

  const updatedUser =
    input.displayName && input.displayName !== user.displayName
      ? await updateUserDisplayName(tx, user.id, input.displayName)
      : user;

  const identity = await ensureIdentity(tx, {
    userId: user.id,
    provider: "dev",
    subject: normalizedEmail,
    email: normalizedEmail,
    claims: {
      provider: "dev",
    },
  });

  return {
    user: ensureActiveUser(updatedUser),
    identity,
  };
}

async function requireProjectAccess(
  meta: RuntimeExecutionMeta,
  projectId: string,
) {
  const auth = await resolveAuthenticatedSession(meta);
  const accessEntry = await getProjectAccessForUser(auth.user.id, projectId);

  if (!accessEntry || !accessEntry.access.canRead) {
    throw new RuntimeError("forbidden", "Project access denied.", 403);
  }

  return {
    ...auth,
    accessEntry,
  };
}

function requireProjectCapability(
  accessEntry: ProjectAccessEntry,
  capability: "canManageMembers" | "canManageAuth" | "canIssueKeys",
  message: string,
) {
  if (!accessEntry.access[capability]) {
    throw new RuntimeError("forbidden", message, 403, {
      projectId: accessEntry.project.id,
      capability,
    });
  }
}

async function buildProjectConsoleState(accessEntry: ProjectAccessEntry) {
  const teamMembers = accessEntry.access.canManageMembers
    ? await listTeamMemberViews(accessEntry.project.teamId)
    : [];
  const projectMembers = accessEntry.access.canManageMembers
    ? await listProjectMemberViews(accessEntry.project.id)
    : [];
  const authProviders = accessEntry.access.canManageAuth
    ? await listProjectAuthProviders(accessEntry.project.id)
    : [];
  const apiKeys = accessEntry.access.canIssueKeys
    ? await listProjectApiKeyViews(accessEntry.project.id)
    : [];
  const serviceAccounts = accessEntry.access.canIssueKeys
    ? await listProjectServiceAccountViews(accessEntry.project.id)
    : [];
  const [environments, activity, runtimeStatus] = await Promise.all([
    listProjectEnvironments(accessEntry.project.id),
    listProjectActivity(accessEntry.project.id),
    getProjectRuntimeStatus(accessEntry.project.id),
  ]);

  return {
    project: accessEntry.project,
    access: accessEntry.access,
    teamMembers,
    projectMembers,
    environments,
    authProviders,
    apiKeys,
    serviceAccounts,
    activity,
    runtime: runtimeStatus,
  };
}

export function registerAuthFunctions(runtime: RuntimeEngine) {
  runtime.registerQuery({
    name: AUTH_CURRENT_USER_QUERY,
    description: "Current authenticated user, active session, team memberships, and project access.",
    input: devSignInInputSchema.partial(),
    output: currentUserOutputSchema,
    deterministic: true,
    execute: async (context) => {
      const auth = await resolveAuthenticatedSession(context);
      return buildCurrentUserState(auth.user, auth.session);
    },
  });

  runtime.registerQuery({
    name: PROJECT_GET_QUERY,
    description: "Return project details and caller access.",
    input: projectDetailInputSchema,
    output: projectDetailOutputSchema,
    deterministic: true,
    execute: async (context, input) => {
      const { accessEntry } = await requireProjectAccess(context, input.projectId);
      return {
        project: accessEntry.project,
        access: accessEntry.access,
        authProviders: await listProjectAuthProviders(input.projectId),
      };
    },
  });

  runtime.registerQuery({
    name: PROJECT_CONSOLE_QUERY,
    description: "Return control-plane state for the selected project.",
    input: projectConsoleInputSchema,
    output: projectConsoleOutputSchema,
    deterministic: true,
    execute: async (context, input) => {
      const { accessEntry } = await requireProjectAccess(context, input.projectId);
      return buildProjectConsoleState(accessEntry);
    },
  });

  runtime.registerMutation({
    name: PROJECT_CREATE_MUTATION,
    description: "Create a project inside a team under explicit team-admin authority.",
    input: createProjectInputSchema,
    output: createProjectOutputSchema,
    execute: async (context, input) => {
      const auth = await resolveAuthenticatedSession(context);
      const teamMembership = await getTeamMembership(input.teamId, auth.user.id, context.tx);

      if (!teamMembership || teamMembership.status !== "active") {
        throw new RuntimeError("forbidden", "Active team membership required.", 403);
      }

      if (!["owner", "admin"].includes(teamMembership.role)) {
        throw new RuntimeError(
          "forbidden",
          "Project creation requires team owner or admin authority.",
          403,
        );
      }

      const slug = slugifyText(input.slug);
      const existingProject = await getProjectByTeamAndSlug(input.teamId, slug, context.tx);

      if (existingProject) {
        throw new RuntimeError("conflict", "Project slug already exists for this team.", 409, {
          teamId: input.teamId,
          slug,
        });
      }

      const project = await insertProject(context.tx, {
        teamId: input.teamId,
        slug,
        name: input.name,
        description: input.description ?? null,
      });
      const projectMembership = await upsertProjectMembership(context.tx, {
        teamId: input.teamId,
        projectId: project.id,
        userId: auth.user.id,
        role: "owner",
      });
      const environments = await Promise.all([
        insertEnvironment(context.tx, {
          teamId: input.teamId,
          projectId: project.id,
          slug: "development",
          name: "Development",
          kind: "development",
        }),
        insertEnvironment(context.tx, {
          teamId: input.teamId,
          projectId: project.id,
          slug: "production",
          name: "Production",
          kind: "production",
          isProtected: true,
        }),
      ]);
      const change = await context.appendChange({
        actor: auth.actor,
        teamId: input.teamId,
        projectId: project.id,
        entityType: "project",
        entityId: project.id,
        eventType: "admin.project.created",
        payload: {
          name: project.name,
          slug: project.slug,
          description: project.description,
        },
      });
      const audit = await context.appendAudit({
        actor: auth.actor,
        changeId: change.changeId,
        teamId: input.teamId,
        projectId: project.id,
        action: "team.projects.create",
        resourceType: "project",
        resourceId: project.id,
        outcome: "success",
        details: {
          name: project.name,
          slug: project.slug,
        },
      });

      return {
        project,
        projectMembership,
        environments,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_UPDATE_MUTATION,
    description: "Rename or update project metadata under project admin authority.",
    input: updateProjectInputSchema,
    output: updateProjectOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canManageMembers",
        "Project settings changes require project admin authority.",
      );

      const project = await updateProjectMetadata(context.tx, {
        projectId: input.projectId,
        name: input.name,
        description: input.description ?? null,
      });

      if (!project) {
        throw new RuntimeError("not_found", "Project not found.", 404);
      }

      const change = await context.appendChange({
        actor,
        teamId: project.teamId,
        projectId: project.id,
        entityType: "project",
        entityId: project.id,
        eventType: "admin.project.updated",
        payload: {
          name: project.name,
          description: project.description,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: project.teamId,
        projectId: project.id,
        action: "project.settings.update",
        resourceType: "project",
        resourceId: project.id,
        outcome: "success",
        details: {
          name: project.name,
        },
      });

      return {
        project,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_SET_LIFECYCLE_MUTATION,
    description: "Archive or delete a project under project admin authority.",
    input: setProjectLifecycleInputSchema,
    output: setProjectLifecycleOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canManageMembers",
        "Project lifecycle changes require project admin authority.",
      );

      const project = await setProjectLifecycleState(context.tx, {
        projectId: input.projectId,
        status: input.status,
      });

      if (!project) {
        throw new RuntimeError("not_found", "Project not found.", 404);
      }

      const change = await context.appendChange({
        actor,
        teamId: project.teamId,
        projectId: project.id,
        entityType: "project",
        entityId: project.id,
        eventType:
          input.status === "deleted" ? "admin.project.deleted" : "admin.project.archived",
        payload: {
          status: project.status,
          reason: input.reason,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: project.teamId,
        projectId: project.id,
        action: "project.lifecycle.set",
        resourceType: "project",
        resourceId: project.id,
        outcome: "success",
        details: {
          status: project.status,
          reason: input.reason,
        },
      });

      return {
        project,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: AUTH_BOOTSTRAP_MUTATION,
    description: "Create first owner, first team, first project, and first session.",
    input: bootstrapSetupInputSchema,
    output: bootstrapSetupOutputSchema,
    execute: async (context, input) => {
      if ((await countUsers(context.tx)) > 0) {
        throw new RuntimeError("conflict", "Bootstrap already completed.", 409);
      }

      const normalizedEmail = normalizeEmail(input.email);
      const user = await insertUser(context.tx, {
        slug: deriveUserSlug(normalizedEmail, input.displayName),
        displayName: input.displayName,
        email: normalizedEmail,
      });

      const identity = await ensureIdentity(context.tx, {
        userId: user.id,
        provider: "dev",
        subject: normalizedEmail,
        email: normalizedEmail,
        claims: {
          provider: "dev",
          bootstrap: true,
        },
      });

      const team = await insertTeam(context.tx, {
        slug: slugifyText(input.teamSlug),
        name: input.teamName,
      });
      const teamMembership = await upsertTeamMembership(context.tx, {
        teamId: team.id,
        userId: user.id,
        role: "owner",
      });
      const project = await insertProject(context.tx, {
        teamId: team.id,
        slug: slugifyText(input.projectSlug),
        name: input.projectName,
      });
      const projectMembership = await upsertProjectMembership(context.tx, {
        teamId: team.id,
        projectId: project.id,
        userId: user.id,
        role: "owner",
      });
      const environments = await Promise.all([
        insertEnvironment(context.tx, {
          teamId: team.id,
          projectId: project.id,
          slug: "development",
          name: "Development",
          kind: "development",
        }),
        insertEnvironment(context.tx, {
          teamId: team.id,
          projectId: project.id,
          slug: "production",
          name: "Production",
          kind: "production",
          isProtected: true,
        }),
      ]);

      const sessionToken = createSessionToken();
      const session = await insertSession(context.tx, {
        userId: user.id,
        sessionTokenHash: hashSecret(sessionToken),
        expiresAt: new Date(context.now.getTime() + 7 * 24 * 3600_000).toISOString(),
      });
      const change = await context.appendChange({
        actor: {
          type: "session",
          sessionId: session.id,
          userId: user.id,
          label: "bootstrap-session",
        },
        teamId: team.id,
        projectId: project.id,
        entityType: "session",
        entityId: session.id,
        eventType: "auth.session.created",
        payload: {
          userId: user.id,
          teamId: team.id,
          projectId: project.id,
        },
      });
      const audit = await context.appendAudit({
        actor: {
          type: "session",
          sessionId: session.id,
          userId: user.id,
          label: "bootstrap-session",
        },
        changeId: change.changeId,
        teamId: team.id,
        projectId: project.id,
        action: "bootstrap.setup",
        resourceType: "project",
        resourceId: project.id,
        outcome: "success",
        details: {
          teamId: team.id,
          ownerUserId: user.id,
        },
      });

      return {
        sessionToken,
        user,
        identity,
        session,
        team,
        teamMembership,
        project,
        projectMembership,
        environments,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: AUTH_DEV_SIGN_IN_MUTATION,
    description: "Development sign-in that creates or reuses a user and issues a session.",
    input: devSignInInputSchema,
    output: devSignInOutputSchema,
    execute: async (context, input) => {
      const { user, identity } = await findOrCreateDevUser(input, context.tx);
      const sessionToken = createSessionToken();
      const session = await insertSession(context.tx, {
        userId: user.id,
        sessionTokenHash: hashSecret(sessionToken),
        expiresAt: new Date(context.now.getTime() + 7 * 24 * 3600_000).toISOString(),
      });

      const actor = {
        type: "session" as const,
        sessionId: session.id,
        userId: user.id,
        label: "dev-sign-in",
      };
      const change = await context.appendChange({
        actor,
        entityType: "session",
        entityId: session.id,
        eventType: "auth.session.created",
        payload: {
          userId: user.id,
          provider: "dev",
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        action: "auth.sign_in.dev",
        resourceType: "session",
        resourceId: session.id,
        outcome: "success",
        details: {
          provider: "dev",
          userId: user.id,
        },
      });

      return {
        sessionToken,
        identity,
        change,
        auditId: audit.id,
        ...(await buildCurrentUserState(user, session)),
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_MEMBER_ADD_MUTATION,
    description: "Add or reactivate project member under explicit project admin authority.",
    input: addProjectMemberInputSchema,
    output: addProjectMemberOutputSchema,
    execute: async (context, input) => {
      const { user: actorUser, actor, accessEntry } = await requireProjectAccess(
        context,
        input.projectId,
      );
      requireProjectCapability(
        accessEntry,
        "canManageMembers",
        "Project member changes require project admin authority.",
      );

      const target = await findOrCreateDevUser(
        {
          email: input.email,
          displayName: input.displayName,
        },
        context.tx,
      );
      const teamMembership = await upsertTeamMembership(context.tx, {
        teamId: accessEntry.project.teamId,
        userId: target.user.id,
        role: target.user.id === actorUser.id ? "owner" : "member",
      });
      const projectMembership = await upsertProjectMembership(context.tx, {
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        userId: target.user.id,
        role: input.role,
      });

      const change = await context.appendChange({
        actor,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        entityType: "project_membership",
        entityId: projectMembership.id,
        eventType: "admin.project_member.upserted",
        payload: {
          membershipId: projectMembership.id,
          targetUserId: target.user.id,
          role: projectMembership.role,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        action: "project.members.upsert",
        resourceType: "project_membership",
        resourceId: projectMembership.id,
        outcome: "success",
        details: {
          targetUserId: target.user.id,
          role: input.role,
        },
      });

      return {
        user: target.user,
        teamMembership,
        projectMembership,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_MEMBER_SET_ROLE_MUTATION,
    description: "Change project member role under explicit project admin authority.",
    input: updateProjectMemberRoleInputSchema,
    output: updateProjectMemberRoleOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canManageMembers",
        "Project role changes require project admin authority.",
      );

      const existing = await getProjectMembership(input.projectId, input.userId, context.tx);

      if (!existing || existing.status !== "active") {
        throw new RuntimeError("not_found", "Project membership not found.", 404);
      }

      const projectMembership = await upsertProjectMembership(context.tx, {
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        userId: input.userId,
        role: input.role,
      });
      const change = await context.appendChange({
        actor,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        entityType: "project_membership",
        entityId: projectMembership.id,
        eventType: "admin.project_member.role_changed",
        payload: {
          targetUserId: input.userId,
          role: input.role,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        action: "project.members.set_role",
        resourceType: "project_membership",
        resourceId: projectMembership.id,
        outcome: "success",
        details: {
          targetUserId: input.userId,
          role: input.role,
        },
      });

      return {
        projectMembership,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: AUTH_SESSION_REVOKE_MUTATION,
    description: "Revoke own session or a project member session under admin authority.",
    input: revokeSessionInputSchema,
    output: revokeSessionOutputSchema,
    execute: async (context, input) => {
      const auth = await resolveAuthenticatedSession(context);
      const targetSession = await getSessionByIdWithUser(input.sessionId, context.tx);

      if (!targetSession) {
        throw new RuntimeError("not_found", "Session not found.", 404);
      }

      if (targetSession.session.id !== auth.session.id) {
        if (!input.projectId) {
          throw new RuntimeError(
            "forbidden",
            "Project context required to revoke another user's session.",
            403,
          );
        }

        const accessEntry = await getProjectAccessForUser(auth.user.id, input.projectId, context.tx);

        if (!accessEntry) {
          throw new RuntimeError("forbidden", "Project access denied.", 403);
        }

        requireProjectCapability(
          accessEntry,
          "canManageMembers",
          "Session revocation for another user requires project admin authority.",
        );

        const targetAccess = await getProjectAccessForUser(
          targetSession.user.id,
          input.projectId,
          context.tx,
        );

        if (!targetAccess) {
          throw new RuntimeError(
            "forbidden",
            "Target session user is outside the selected project.",
            403,
          );
        }
      }

      const session = await revokeSession(context.tx, input.sessionId);

      if (!session) {
        throw new RuntimeError("not_found", "Session not found.", 404);
      }

      const change = await context.appendChange({
        actor: auth.actor,
        entityType: "session",
        entityId: session.id,
        eventType: "auth.session.revoked",
        payload: {
          sessionId: session.id,
          targetUserId: session.userId,
          reason: input.reason,
          projectId: input.projectId ?? null,
        },
      });
      const audit = await context.appendAudit({
        actor: auth.actor,
        changeId: change.changeId,
        projectId: input.projectId ?? null,
        action: "auth.session.revoke",
        resourceType: "session",
        resourceId: session.id,
        outcome: "success",
        details: {
          targetUserId: session.userId,
          reason: input.reason,
        },
      });

      return {
        session,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_AUTH_PROVIDER_UPSERT_MUTATION,
    description: "Configure auth provider metadata with explicit review evidence.",
    input: upsertProjectAuthProviderInputSchema,
    output: upsertProjectAuthProviderOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canManageAuth",
        "Auth provider changes require project auth authority.",
      );

      const authProvider = await upsertProjectAuthProvider(context.tx, {
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        provider: input.provider,
        status: input.status,
        config: input.config,
      });
      const change = await context.appendChange({
        actor,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        entityType: "project_auth_provider",
        entityId: authProvider.id,
        eventType: "auth.provider.upserted",
        payload: {
          provider: input.provider,
          status: input.status,
          reviewed: input.reviewed,
          policyNote: input.policyNote,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        action: "project.auth_provider.upsert",
        resourceType: "project_auth_provider",
        resourceId: authProvider.id,
        outcome: "success",
        details: {
          provider: input.provider,
          policyNote: input.policyNote,
        },
      });

      return {
        authProvider,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_API_KEY_CREATE_MUTATION,
    description: "Issue project API key with hashed secret storage and audit trail.",
    input: createApiKeyInputSchema,
    output: createApiKeyOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry, user } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canIssueKeys",
        "API key creation requires project key authority.",
      );

      const keyMaterial = createKeyMaterial("xak");
      const apiKey = await insertApiKey(context.tx, {
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        userId: user.id,
        name: input.name,
        keyPrefix: keyMaterial.keyPrefix,
        secretHash: keyMaterial.secretHash,
        scopes: input.scopes,
        expiresAt: input.expiresAt ?? null,
      });
      const change = await context.appendChange({
        actor,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        entityType: "api_key",
        entityId: apiKey.id,
        eventType: "auth.api_key.created",
        payload: {
          apiKeyId: apiKey.id,
          keyPrefix: apiKey.keyPrefix,
          scopes: apiKey.scopes,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        action: "project.api_key.create",
        resourceType: "api_key",
        resourceId: apiKey.id,
        outcome: "success",
        details: {
          keyPrefix: apiKey.keyPrefix,
          scopes: apiKey.scopes,
        },
      });

      return {
        apiKey,
        secret: keyMaterial.secret,
        change,
        auditId: audit.id,
      };
    },
  });

  runtime.registerMutation({
    name: PROJECT_SERVICE_ACCOUNT_CREATE_MUTATION,
    description: "Create project service account and first key with audit trail.",
    input: createServiceAccountInputSchema,
    output: createServiceAccountOutputSchema,
    execute: async (context, input) => {
      const { actor, accessEntry } = await requireProjectAccess(context, input.projectId);
      requireProjectCapability(
        accessEntry,
        "canIssueKeys",
        "Service-account creation requires project key authority.",
      );

      const serviceAccount = await insertServiceAccount(context.tx, {
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        slug: slugifyText(input.slug),
        name: input.name,
        description: input.description ?? null,
      });
      const keyMaterial = createKeyMaterial("xsk");
      const key = await insertServiceAccountKey(context.tx, {
        serviceAccountId: serviceAccount.id,
        keyPrefix: keyMaterial.keyPrefix,
        secretHash: keyMaterial.secretHash,
        scopes: input.scopes,
        expiresAt: input.expiresAt ?? null,
      });
      const change = await context.appendChange({
        actor,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        entityType: "service_account",
        entityId: serviceAccount.id,
        eventType: "auth.service_account.created",
        payload: {
          serviceAccountId: serviceAccount.id,
          keyPrefix: key.keyPrefix,
          scopes: key.scopes,
        },
      });
      const audit = await context.appendAudit({
        actor,
        changeId: change.changeId,
        teamId: accessEntry.project.teamId,
        projectId: accessEntry.project.id,
        action: "project.service_account.create",
        resourceType: "service_account",
        resourceId: serviceAccount.id,
        outcome: "success",
        details: {
          keyPrefix: key.keyPrefix,
          scopes: key.scopes,
        },
      });

      return {
        serviceAccount,
        key,
        secret: keyMaterial.secret,
        change,
        auditId: audit.id,
      };
    },
  });
}
