import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { runtime, runtimeNames } from "../src/runtime/index.ts";
import { cleanupAuthTestTracker, createAuthTestTracker } from "./helpers/auth-cleanup.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();
const tracker = createAuthTestTracker();

beforeAll(async () => {
  await sql.unsafe(schemaSql);
});

afterEach(async () => {
  await cleanupAuthTestTracker(tracker);
});

afterAll(async () => {
  await closeDb();
});

test("phase 4 bootstrap creates owner hierarchy and current-user access", async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const result = await runtime.executeMutation<{
    sessionToken: string;
    user: { id: string; email: string };
    session: { id: string };
    team: { id: string };
    project: { id: string };
    teamMembership: { role: string };
    projectMembership: { role: string };
    environments: Array<{ slug: string }>;
    change: { changeId: number; eventType: string };
    auditId: number;
  }>(runtimeNames.mutations.authBootstrap, {
    email: `owner-${slug}@example.com`,
    displayName: `Owner ${slug}`,
    teamSlug: `team-${slug}`,
    teamName: `Team ${slug}`,
    projectSlug: `project-${slug}`,
    projectName: `Project ${slug}`,
  });

  tracker.userIds.add(result.user.id);
  tracker.teamIds.add(result.team.id);
  tracker.changeIds.add(result.change.changeId);
  tracker.auditIds.add(result.auditId);

  expect(result.sessionToken.startsWith("xrs_sess_")).toBe(true);
  expect(result.teamMembership.role).toBe("owner");
  expect(result.projectMembership.role).toBe("owner");
  expect(result.environments.map((environment) => environment.slug).sort()).toEqual([
    "development",
    "production",
  ]);
  expect(result.change.eventType).toBe("auth.session.created");

  const me = await runtime.executeQuery<{
    user: { id: string };
    session: { id: string };
    teams: Array<{ membership: { role: string } }>;
    projects: Array<{ access: { effectiveRole: string | null; canManageMembers: boolean } }>;
  }>(
    runtimeNames.queries.authCurrentUser,
    {},
    {
      actor: {
        type: "session",
        sessionId: result.session.id,
        userId: result.user.id,
      },
    },
  );

  expect(me.user.id).toBe(result.user.id);
  expect(me.session.id).toBe(result.session.id);
  expect(me.teams[0]?.membership.role).toBe("owner");
  expect(me.projects[0]?.access.effectiveRole).toBe("owner");
  expect(me.projects[0]?.access.canManageMembers).toBe(true);
});

test("phase 4 enforces project member boundary and reviewed auth-provider changes", async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const bootstrap = await runtime.executeMutation<{
    user: { id: string };
    session: { id: string };
    team: { id: string };
    project: { id: string };
    change: { changeId: number };
    auditId: number;
  }>(runtimeNames.mutations.authBootstrap, {
    email: `owner-${slug}@example.com`,
    displayName: `Owner ${slug}`,
    teamSlug: `team-${slug}`,
    teamName: `Team ${slug}`,
    projectSlug: `project-${slug}`,
    projectName: `Project ${slug}`,
  });

  tracker.userIds.add(bootstrap.user.id);
  tracker.teamIds.add(bootstrap.team.id);
  tracker.changeIds.add(bootstrap.change.changeId);
  tracker.auditIds.add(bootstrap.auditId);

  const addMember = await runtime.executeMutation<{
    user: { id: string };
    change: { changeId: number };
    auditId: number;
  }>(
    runtimeNames.mutations.projectsMembersAdd,
    {
      projectId: bootstrap.project.id,
      email: `viewer-${slug}@example.com`,
      displayName: `Viewer ${slug}`,
      role: "viewer",
    },
    {
      actor: {
        type: "session",
        sessionId: bootstrap.session.id,
        userId: bootstrap.user.id,
      },
    },
  );

  tracker.userIds.add(addMember.user.id);
  tracker.changeIds.add(addMember.change.changeId);
  tracker.auditIds.add(addMember.auditId);

  const viewerSignIn = await runtime.executeMutation<{
    user: { id: string };
    session: { id: string };
    change: { changeId: number };
    auditId: number;
  }>(runtimeNames.mutations.authDevSignIn, {
    email: `viewer-${slug}@example.com`,
    displayName: `Viewer ${slug}`,
  });

  tracker.userIds.add(viewerSignIn.user.id);
  tracker.changeIds.add(viewerSignIn.change.changeId);
  tracker.auditIds.add(viewerSignIn.auditId);

  let addMemberErrorCode = "";

  try {
    await runtime.executeMutation(
      runtimeNames.mutations.projectsMembersAdd,
      {
        projectId: bootstrap.project.id,
        email: `blocked-${slug}@example.com`,
        role: "viewer",
      },
      {
        actor: {
          type: "session",
          sessionId: viewerSignIn.session.id,
          userId: viewerSignIn.user.id,
        },
      },
    );
  } catch (error) {
    addMemberErrorCode = (error as { code?: string }).code ?? "";
  }

  expect(addMemberErrorCode).toBe("forbidden");

  let providerErrorCode = "";

  try {
    await runtime.executeMutation(
      runtimeNames.mutations.projectsAuthProvidersUpsert,
      {
        projectId: bootstrap.project.id,
        provider: "google",
        status: "active",
        config: {
          clientId: `client-${slug}`,
        },
        reviewed: false,
        policyNote: "too short",
      },
      {
        actor: {
          type: "session",
          sessionId: bootstrap.session.id,
          userId: bootstrap.user.id,
        },
      },
    );
  } catch (error) {
    providerErrorCode = (error as { code?: string }).code ?? "";
  }

  expect(providerErrorCode).toBe("invalid_input");

  const provider = await runtime.executeMutation<{
    authProvider: { id: string; provider: string };
    change: { changeId: number; eventType: string };
    auditId: number;
  }>(
    runtimeNames.mutations.projectsAuthProvidersUpsert,
    {
      projectId: bootstrap.project.id,
      provider: "google",
      status: "active",
      config: {
        clientId: `client-${slug}`,
      },
      reviewed: true,
      policyNote: "Reviewed by owner for dev bootstrap.",
    },
    {
      actor: {
        type: "session",
        sessionId: bootstrap.session.id,
        userId: bootstrap.user.id,
      },
    },
  );

  tracker.changeIds.add(provider.change.changeId);
  tracker.auditIds.add(provider.auditId);

  expect(provider.authProvider.provider).toBe("google");
  expect(provider.change.eventType).toBe("auth.provider.upserted");
});

test("phase 4 issues API keys and service-account keys with audit trail", async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const bootstrap = await runtime.executeMutation<{
    user: { id: string };
    session: { id: string };
    team: { id: string };
    project: { id: string };
    change: { changeId: number };
    auditId: number;
  }>(runtimeNames.mutations.authBootstrap, {
    email: `owner-${slug}@example.com`,
    displayName: `Owner ${slug}`,
    teamSlug: `team-${slug}`,
    teamName: `Team ${slug}`,
    projectSlug: `project-${slug}`,
    projectName: `Project ${slug}`,
  });

  tracker.userIds.add(bootstrap.user.id);
  tracker.teamIds.add(bootstrap.team.id);
  tracker.changeIds.add(bootstrap.change.changeId);
  tracker.auditIds.add(bootstrap.auditId);

  const apiKey = await runtime.executeMutation<{
    apiKey: { id: string; keyPrefix: string };
    secret: string;
    change: { changeId: number };
    auditId: number;
  }>(
    runtimeNames.mutations.projectsApiKeysCreate,
    {
      projectId: bootstrap.project.id,
      name: "Primary CI Key",
      scopes: ["deployments:read", "deployments:write"],
    },
    {
      actor: {
        type: "session",
        sessionId: bootstrap.session.id,
        userId: bootstrap.user.id,
      },
    },
  );

  tracker.changeIds.add(apiKey.change.changeId);
  tracker.auditIds.add(apiKey.auditId);

  expect(apiKey.secret.startsWith(apiKey.apiKey.keyPrefix)).toBe(true);

  const serviceAccount = await runtime.executeMutation<{
    serviceAccount: { id: string; slug: string };
    key: { keyPrefix: string };
    secret: string;
    change: { changeId: number };
    auditId: number;
  }>(
    runtimeNames.mutations.projectsServiceAccountsCreate,
    {
      projectId: bootstrap.project.id,
      slug: `ci-${slug}`,
      name: "CI Agent",
      scopes: ["deployments:write"],
    },
    {
      actor: {
        type: "session",
        sessionId: bootstrap.session.id,
        userId: bootstrap.user.id,
      },
    },
  );

  tracker.changeIds.add(serviceAccount.change.changeId);
  tracker.auditIds.add(serviceAccount.auditId);

  expect(serviceAccount.serviceAccount.slug).toBe(`ci-${slug}`);
  expect(serviceAccount.secret.startsWith(serviceAccount.key.keyPrefix)).toBe(true);

  const [auditCount] = await sql<{ total: number }[]>`
    select count(*)::int as total
    from audit_records
    where id in (${apiKey.auditId}, ${serviceAccount.auditId})
  `;

  expect(auditCount.total).toBe(2);
});
