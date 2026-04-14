import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { startAppServer, type AppServer } from "../src/server.ts";
import { cleanupAuthTestTracker, createAuthTestTracker } from "./helpers/auth-cleanup.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();
const tracker = createAuthTestTracker();

let appServer: AppServer;
let baseUrl = "";

function cookieFrom(response: Response) {
  const raw = response.headers.get("set-cookie");
  return raw ? raw.split(";", 1)[0] ?? "" : "";
}

function formHeaders(cookie?: string) {
  return {
    "content-type": "application/x-www-form-urlencoded",
    ...(cookie ? { cookie } : {}),
  };
}

function formBody(values: Record<string, string>) {
  return new URLSearchParams(values);
}

async function readJson<T>(response: Response) {
  return response.json() as Promise<T>;
}

async function readText(response: Response) {
  return response.text();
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

test("phase 5 control plane covers bootstrap, auth config, key issuance, and viewer gating", async () => {
  const slug = crypto.randomUUID().slice(0, 8);

  const landingResponse = await fetch(`${baseUrl}/app`);
  expect(landingResponse.status).toBe(200);
  expect(await readText(landingResponse)).toContain("Bring The Console Online");

  const bootstrapResponse = await fetch(`${baseUrl}/app/bootstrap`, {
    method: "POST",
    headers: formHeaders(),
    body: formBody({
      email: `owner-${slug}@example.com`,
      displayName: `Owner ${slug}`,
      teamSlug: `team-${slug}`,
      teamName: `Team ${slug}`,
      projectSlug: `project-${slug}`,
      projectName: `Project ${slug}`,
    }),
    redirect: "manual",
  });

  expect(bootstrapResponse.status).toBe(303);
  const ownerCookie = cookieFrom(bootstrapResponse);
  expect(ownerCookie).toContain("xerium_session=");

  const ownerMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: ownerCookie },
  });
  expect(ownerMeResponse.status).toBe(200);
  const ownerMe = await readJson<{
    user: { id: string };
    teams: Array<{ team: { id: string } }>;
    projects: Array<{ project: { id: string } }>;
  }>(ownerMeResponse);

  tracker.userIds.add(ownerMe.user.id);
  tracker.teamIds.add(ownerMe.teams[0]!.team.id);

  const createProjectResponse = await fetch(`${baseUrl}/app/projects/create`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      teamId: ownerMe.teams[0]!.team.id,
      name: `Admin ${slug}`,
      slug: `admin-${slug}`,
      description: `Admin surface ${slug}`,
    }),
    redirect: "manual",
  });

  expect(createProjectResponse.status).toBe(303);
  const newProjectLocation = createProjectResponse.headers.get("location") ?? "";
  const newProjectId = newProjectLocation.split("/").pop()?.split("?")[0] ?? "";
  expect(newProjectId.length).toBeGreaterThan(0);

  const renameResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}/settings`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      name: `Renamed ${slug}`,
      description: `Renamed description ${slug}`,
    }),
  });

  expect(renameResponse.status).toBe(200);
  expect(await readText(renameResponse)).toContain(`Renamed ${slug}`);

  const providerResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}/providers`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      provider: "dev",
      status: "active",
      configJson: JSON.stringify({ allowPasswordless: true }),
      reviewed: "true",
      policyNote: "Reviewed for Phase 5 admin console coverage.",
    }),
  });

  expect(providerResponse.status).toBe(200);
  expect(await readText(providerResponse)).toContain("Provider saved");

  const apiKeyResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}/api-keys`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      name: `Deploy Bot ${slug}`,
      scopes: "deploy:write,logs:read",
      expiresAt: "",
    }),
  });

  expect(apiKeyResponse.status).toBe(200);
  expect(await readText(apiKeyResponse)).toContain("xak_");

  const serviceAccountResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}/service-accounts`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      name: `Preview Worker ${slug}`,
      slug: `preview-worker-${slug}`,
      description: `Worker ${slug}`,
      scopes: "deploy:write",
      expiresAt: "",
    }),
  });

  expect(serviceAccountResponse.status).toBe(200);
  expect(await readText(serviceAccountResponse)).toContain("xsk_");

  const addMemberResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}/members`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      email: `viewer-${slug}@example.com`,
      displayName: `Viewer ${slug}`,
      role: "viewer",
    }),
  });

  expect(addMemberResponse.status).toBe(200);
  expect(await readText(addMemberResponse)).toContain(`viewer-${slug}@example.com`);

  const memberSignInResponse = await fetch(`${baseUrl}/app/sign-in`, {
    method: "POST",
    headers: formHeaders(),
    body: formBody({
      email: `viewer-${slug}@example.com`,
      displayName: `Viewer ${slug}`,
    }),
    redirect: "manual",
  });

  expect(memberSignInResponse.status).toBe(303);
  const memberCookie = cookieFrom(memberSignInResponse);

  const memberMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: memberCookie },
  });
  const memberMe = await readJson<{ user: { id: string } }>(memberMeResponse);
  tracker.userIds.add(memberMe.user.id);

  const memberConsoleResponse = await fetch(`${baseUrl}/api/projects/${newProjectId}/console`, {
    headers: { cookie: memberCookie },
  });
  expect(memberConsoleResponse.status).toBe(200);
  const memberConsole = await readJson<{
    teamMembers: unknown[];
    authProviders: unknown[];
    apiKeys: unknown[];
    serviceAccounts: unknown[];
  }>(memberConsoleResponse);

  expect(memberConsole.teamMembers).toHaveLength(0);
  expect(memberConsole.authProviders).toHaveLength(0);
  expect(memberConsole.apiKeys).toHaveLength(0);
  expect(memberConsole.serviceAccounts).toHaveLength(0);

  const memberPageResponse = await fetch(`${baseUrl}/app/projects/${newProjectId}`, {
    headers: { cookie: memberCookie },
  });
  expect(memberPageResponse.status).toBe(200);
  const memberPage = await readText(memberPageResponse);
  expect(memberPage).toContain("Project settings are read-only for your current role.");
  expect(memberPage).toContain("Auth provider controls are hidden for your current role.");
  expect(memberPage).toContain("Key issuance is hidden for your current role.");
});

test("phase 5 control plane covers archive and delete safety flows", async () => {
  const slug = crypto.randomUUID().slice(0, 8);

  const bootstrapResponse = await fetch(`${baseUrl}/app/bootstrap`, {
    method: "POST",
    headers: formHeaders(),
    body: formBody({
      email: `owner-archive-${slug}@example.com`,
      displayName: `Owner ${slug}`,
      teamSlug: `team-archive-${slug}`,
      teamName: `Team ${slug}`,
      projectSlug: `project-archive-${slug}`,
      projectName: `Project ${slug}`,
    }),
    redirect: "manual",
  });

  const ownerCookie = cookieFrom(bootstrapResponse);
  const ownerMeResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: ownerCookie },
  });
  const ownerMe = await readJson<{
    user: { id: string };
    teams: Array<{ team: { id: string } }>;
    projects: Array<{ project: { id: string } }>;
  }>(ownerMeResponse);

  tracker.userIds.add(ownerMe.user.id);
  tracker.teamIds.add(ownerMe.teams[0]!.team.id);

  const archiveCreateResponse = await fetch(`${baseUrl}/app/projects/create`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      teamId: ownerMe.teams[0]!.team.id,
      name: `Archive ${slug}`,
      slug: `archive-${slug}`,
      description: `Archive target ${slug}`,
    }),
    redirect: "manual",
  });
  const archiveProjectId = (archiveCreateResponse.headers.get("location") ?? "").split("/").pop()?.split("?")[0] ?? "";

  const archiveResponse = await fetch(`${baseUrl}/app/projects/${archiveProjectId}/archive`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({ reason: "Archiving after Phase 5 validation pass." }),
    redirect: "manual",
  });

  expect(archiveResponse.status).toBe(303);
  const afterArchiveResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: ownerCookie },
  });
  const afterArchive = await readJson<{
    projects: Array<{ project: { id: string } }>;
  }>(afterArchiveResponse);
  expect(afterArchive.projects.some((entry) => entry.project.id === archiveProjectId)).toBe(false);

  const deleteCreateResponse = await fetch(`${baseUrl}/app/projects/create`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      teamId: ownerMe.teams[0]!.team.id,
      name: `Delete ${slug}`,
      slug: `delete-${slug}`,
      description: `Delete target ${slug}`,
    }),
    redirect: "manual",
  });
  const deleteProjectId = (deleteCreateResponse.headers.get("location") ?? "").split("/").pop()?.split("?")[0] ?? "";

  const badDeleteResponse = await fetch(`${baseUrl}/app/projects/${deleteProjectId}/delete`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      reason: "Intentional delete rehearsal for Phase 5.",
      confirmation: "wrong-slug",
    }),
  });

  expect(badDeleteResponse.status).toBe(200);
  expect(await readText(badDeleteResponse)).toContain("Type the exact project slug before deleting the project.");

  const deleteResponse = await fetch(`${baseUrl}/app/projects/${deleteProjectId}/delete`, {
    method: "POST",
    headers: formHeaders(ownerCookie),
    body: formBody({
      reason: "Intentional delete rehearsal for Phase 5.",
      confirmation: `delete-${slug}`,
    }),
    redirect: "manual",
  });

  expect(deleteResponse.status).toBe(303);
  const afterDeleteResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: ownerCookie },
  });
  const afterDelete = await readJson<{
    projects: Array<{ project: { id: string } }>;
  }>(afterDeleteResponse);
  expect(afterDelete.projects.some((entry) => entry.project.id === deleteProjectId)).toBe(false);
});