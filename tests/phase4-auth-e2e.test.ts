import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { startAppServer, type AppServer } from "../src/server.ts";
import { cleanupAuthTestTracker, createAuthTestTracker } from "./helpers/auth-cleanup.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();
const tracker = createAuthTestTracker();

let appServer: AppServer;
let baseUrl = "";

function authHeaders(token: string) {
  return {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
}

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

beforeAll(async () => {
  await sql.unsafe(schemaSql);
  appServer = await startAppServer({ port: 0 });
  baseUrl = `http://127.0.0.1:${appServer.server.port}`;
});

afterEach(async () => {
  await cleanupAuthTestTracker(tracker);
});

afterAll(async () => {
  await appServer.shutdown(false);
  await closeDb();
});

test("phase 4 e2e covers sign-in, project access, role changes, and session invalidation", async () => {
  const slug = crypto.randomUUID().slice(0, 8);

  const bootstrapResponse = await fetch(`${baseUrl}/api/setup/bootstrap`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: `owner-${slug}@example.com`,
      displayName: `Owner ${slug}`,
      teamSlug: `team-${slug}`,
      teamName: `Team ${slug}`,
      projectSlug: `project-${slug}`,
      projectName: `Project ${slug}`,
    }),
  });

  expect(bootstrapResponse.status).toBe(201);
  const bootstrap = (await readJson(bootstrapResponse)) as {
    sessionToken: string;
    user: { id: string };
    session: { id: string };
    team: { id: string };
    project: { id: string };
    change: { changeId: number };
    auditId: number;
  };

  tracker.userIds.add(bootstrap.user.id);
  tracker.teamIds.add(bootstrap.team.id);
  tracker.changeIds.add(bootstrap.change.changeId);
  tracker.auditIds.add(bootstrap.auditId);

  const addMemberResponse = await fetch(
    `${baseUrl}/api/projects/${bootstrap.project.id}/memberships`,
    {
      method: "POST",
      headers: authHeaders(bootstrap.sessionToken),
      body: JSON.stringify({
        email: `member-${slug}@example.com`,
        displayName: `Member ${slug}`,
        role: "viewer",
      }),
    },
  );

  expect(addMemberResponse.status).toBe(201);
  const addMember = (await readJson(addMemberResponse)) as {
    user: { id: string };
    change: { changeId: number };
    auditId: number;
  };

  tracker.userIds.add(addMember.user.id);
  tracker.changeIds.add(addMember.change.changeId);
  tracker.auditIds.add(addMember.auditId);

  const memberSignInResponse = await fetch(`${baseUrl}/api/auth/dev/sign-in`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: `member-${slug}@example.com`,
      displayName: `Member ${slug}`,
    }),
  });

  expect(memberSignInResponse.status).toBe(201);
  const memberSignIn = (await readJson(memberSignInResponse)) as {
    sessionToken: string;
    user: { id: string };
    session: { id: string };
    change: { changeId: number };
    auditId: number;
  };

  tracker.userIds.add(memberSignIn.user.id);
  tracker.changeIds.add(memberSignIn.change.changeId);
  tracker.auditIds.add(memberSignIn.auditId);

  const memberMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      authorization: `Bearer ${memberSignIn.sessionToken}`,
    },
  });

  expect(memberMeResponse.status).toBe(200);
  const memberMe = (await readJson(memberMeResponse)) as {
    projects: Array<{ access: { effectiveRole: string | null } }>;
  };

  expect(memberMe.projects[0]?.access.effectiveRole).toBe("viewer");

  const roleUpdateResponse = await fetch(
    `${baseUrl}/api/projects/${bootstrap.project.id}/memberships/${memberSignIn.user.id}`,
    {
      method: "PATCH",
      headers: authHeaders(bootstrap.sessionToken),
      body: JSON.stringify({
        role: "developer",
      }),
    },
  );

  expect(roleUpdateResponse.status).toBe(200);
  const roleUpdate = (await readJson(roleUpdateResponse)) as {
    change: { changeId: number };
    auditId: number;
  };

  tracker.changeIds.add(roleUpdate.change.changeId);
  tracker.auditIds.add(roleUpdate.auditId);

  const projectResponse = await fetch(`${baseUrl}/api/projects/${bootstrap.project.id}`, {
    headers: {
      authorization: `Bearer ${memberSignIn.sessionToken}`,
    },
  });

  expect(projectResponse.status).toBe(200);
  const projectDetail = (await readJson(projectResponse)) as {
    access: { effectiveRole: string | null };
  };

  expect(projectDetail.access.effectiveRole).toBe("developer");

  const revokeResponse = await fetch(`${baseUrl}/api/auth/sessions/revoke`, {
    method: "POST",
    headers: authHeaders(bootstrap.sessionToken),
    body: JSON.stringify({
      projectId: bootstrap.project.id,
      sessionId: memberSignIn.session.id,
      reason: "Role changed and session refresh required.",
    }),
  });

  expect(revokeResponse.status).toBe(200);
  const revoke = (await readJson(revokeResponse)) as {
    change: { changeId: number };
    auditId: number;
  };

  tracker.changeIds.add(revoke.change.changeId);
  tracker.auditIds.add(revoke.auditId);

  const revokedMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: {
      authorization: `Bearer ${memberSignIn.sessionToken}`,
    },
  });

  expect(revokedMeResponse.status).toBe(403);
  const revokedBody = (await readJson(revokedMeResponse)) as {
    error: string;
  };

  expect(revokedBody.error).toBe("forbidden");
});
