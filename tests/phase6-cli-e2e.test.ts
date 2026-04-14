import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { createClient } from "../src/sdk/index.ts";
import { startAppServer, type AppServer } from "../src/server.ts";
import { readProjectLink, readSessionProfile, resolveCliPaths } from "../src/cli/config.ts";
import { runBootstrapCommand } from "../src/cli/commands/bootstrap.ts";
import { cleanupAuthTestTracker, createAuthTestTracker } from "./helpers/auth-cleanup.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();
const tracker = createAuthTestTracker();
const taskIds = new Set<string>();
const repoRoot = process.cwd();

let appServer: AppServer;
let baseUrl = "";

async function readStreamText(stream: ReadableStream<Uint8Array> | null) {
  if (!stream) {
    return "";
  }

  return new Response(stream).text();
}

async function runCliJson(
  args: string[],
  options: {
    cwd: string;
    homeDir: string;
  },
) {
  const child = Bun.spawn(
    [
      process.execPath,
      "run",
      "cli",
      "--",
      ...args,
      "--cwd",
      options.cwd,
      "--home-dir",
      options.homeDir,
    ],
    {
      cwd: repoRoot,
      env: {
        ...Bun.env,
        HOME: options.homeDir,
        USERPROFILE: options.homeDir,
      },
      stderr: "pipe",
      stdout: "pipe",
    },
  );

  const [exitCode, stderrText, stdoutText] = await Promise.all([
    child.exited,
    readStreamText(child.stderr),
    readStreamText(child.stdout),
  ]);

  if (exitCode !== 0) {
    throw new Error(`CLI command failed with exit code ${exitCode}: ${stderrText.trim() || stdoutText.trim()}`);
  }

  const trimmed = stdoutText.trim();

  if (!trimmed) {
    throw new Error("CLI command returned no JSON output.");
  }

  return JSON.parse(trimmed) as unknown;
}

beforeAll(async () => {
  await sql.unsafe(schemaSql);
  appServer = await startAppServer({ port: 0 });
  baseUrl = `http://127.0.0.1:${appServer.server.port}`;
});

afterEach(async () => {
  for (const taskId of taskIds) {
    await sql`
      delete from tasks
      where id = ${taskId}
    `;
  }

  taskIds.clear();
  await cleanupAuthTestTracker(tracker);
});

afterAll(async () => {
  await appServer.shutdown(false);
  await closeDb();
});

test(
  "phase 6 real CLI subprocess covers bootstrap, project link, and dev health",
  async () => {
  const slug = crypto.randomUUID().slice(0, 8);
  const tempRoot = await mkdtemp(join(tmpdir(), "xerium-phase6-"));
  const cwd = join(tempRoot, "workspace");
  const homeDir = join(tempRoot, "home");

  await mkdir(cwd, { recursive: true });
  await mkdir(homeDir, { recursive: true });

  try {
    const bootstrap = (await runCliJson(
      [
        "bootstrap",
        "--base-url",
        baseUrl,
        "--email",
        `owner-cli-${slug}@example.com`,
        "--display-name",
        `Owner ${slug}`,
        "--team-slug",
        `team-cli-${slug}`,
        "--team-name",
        `Team ${slug}`,
        "--project-slug",
        `project-cli-${slug}`,
        "--project-name",
        `Project ${slug}`,
      ],
      { cwd, homeDir },
    )) as {
      projectId: string;
      userId: string;
    };

    const teamRows = await sql<{ teamId: string }[]>`
      select team_id as "teamId"
      from projects
      where id = ${bootstrap.projectId}
    `;

    expect(teamRows.length).toBe(1);
    tracker.userIds.add(bootstrap.userId);
    tracker.teamIds.add(teamRows[0]!.teamId);

    const paths = resolveCliPaths({ cwd, homeDir });
    const sessionProfile = await readSessionProfile(paths);
    const projectLink = await readProjectLink(paths);

    expect(sessionProfile?.email).toBe(`owner-cli-${slug}@example.com`);
    expect(sessionProfile?.baseUrl).toBe(baseUrl);
    expect(projectLink?.projectId).toBe(bootstrap.projectId);

    const link = (await runCliJson(["project", "link", "--project-id", bootstrap.projectId], {
      cwd,
      homeDir,
    })) as {
      projectId: string;
      status: string;
    };

    expect(link.projectId).toBe(bootstrap.projectId);
    expect(link.status).toBe("active");

    const health = (await runCliJson(["dev", "health", "--base-url", baseUrl], {
      cwd,
      homeDir,
    })) as {
      body: { ok: boolean };
      status: number;
      subcommand: string;
    };

    expect(health.subcommand).toBe("health");
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);
  } finally {
    await rm(tempRoot, { force: true, recursive: true });
  }
  },
  20000,
);

test(
  "phase 6 SDK dev sign-in, project access, and realtime stay within approved routes",
  async () => {
    const slug = crypto.randomUUID().slice(0, 8);
    const tempRoot = await mkdtemp(join(tmpdir(), "xerium-phase6-auth-"));
    const cwd = join(tempRoot, "workspace");
    const homeDir = join(tempRoot, "home");

    await mkdir(cwd, { recursive: true });
    await mkdir(homeDir, { recursive: true });

    try {
      const bootstrap = await runBootstrapCommand({
        baseUrl,
        cwd,
        displayName: `Owner ${slug}`,
        email: `owner-sdk-${slug}@example.com`,
        homeDir,
        projectName: `Project ${slug}`,
        projectSlug: `project-sdk-${slug}`,
        teamName: `Team ${slug}`,
        teamSlug: `team-sdk-${slug}`,
      });

      tracker.userIds.add(bootstrap.result.user.id);
      tracker.teamIds.add(bootstrap.result.team.id);
      tracker.changeIds.add(bootstrap.result.change.changeId);
      tracker.auditIds.add(bootstrap.result.auditId);

      const client = createClient({ baseUrl });
      const signIn = await client.auth.devSignIn({
        displayName: bootstrap.result.user.displayName,
        email: bootstrap.result.user.email,
      });

      tracker.changeIds.add(signIn.change.changeId);
      tracker.auditIds.add(signIn.auditId);

      expect(signIn.user.id).toBe(bootstrap.result.user.id);
      expect(client.getSessionToken()).toBe(signIn.sessionToken);

      const currentUser = await client.auth.currentUser();
      expect(currentUser.user.id).toBe(bootstrap.result.user.id);

      const consoleState = await client.projects.console({ projectId: bootstrap.result.project.id });
      expect(consoleState.project.id).toBe(bootstrap.result.project.id);
      expect(consoleState.access.canRead).toBe(true);

      const subscription = await client.tasks.subscribe({ after: 0 });

      try {
        const created = await client.tasks.create({
          status: "open",
          title: `CLI Task ${slug}`,
        });
        taskIds.add(created.task.id);
        tracker.changeIds.add(created.change.changeId);

        const changed = await subscription.waitFor(
          (message) => message.type === "task.changed" && message.change.entityId === created.task.id,
          { timeoutMs: 8000 },
        );

        expect(changed.type).toBe("task.changed");
        expect(changed.change.entityId).toBe(created.task.id);

        const tasks = await client.tasks.list({ limit: 10 });
        expect(tasks.tasks.some((task) => task.id === created.task.id)).toBe(true);
      } finally {
        subscription.close();
      }
    } finally {
      await rm(tempRoot, { force: true, recursive: true });
    }
  },
  15000,
);
