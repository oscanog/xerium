import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import { startAppServer, type AppServer } from "../src/server.ts";
import { cleanupAuthTestTracker, createAuthTestTracker } from "./helpers/auth-cleanup.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();
const repoRoot = process.cwd();
const tracker = createAuthTestTracker();
const taskIds = new Set<string>();

let appServer: AppServer;
let baseUrl = "";

type SmokeSummary = {
  admin: {
    auditIds: number[];
  };
  app: {
    contentType: string;
    hasBootstrapText: boolean;
    status: number;
  };
  auth: {
    email: string;
    projectCount: number;
    sessionTokenIssued: boolean;
    teamCount: number;
    userId: string;
  };
  cleanup: {
    archived: boolean;
  };
  health: {
    ok: boolean;
    status: number;
  };
  ids: {
    projectId: string;
    taskId: string;
    teamId: string;
  };
  realtime: {
    changeId: number;
    messageType: string;
    watermark: number;
  };
};

async function readStreamText(stream: ReadableStream<Uint8Array> | null) {
  if (!stream) {
    return "";
  }

  return new Response(stream).text();
}

async function runSmoke(args: string[]) {
  const child = Bun.spawn([process.execPath, "scripts/deployed-smoke.ts", ...args], {
    cwd: repoRoot,
    stderr: "pipe",
    stdout: "pipe",
  });

  const [exitCode, stderrText, stdoutText] = await Promise.all([
    child.exited,
    readStreamText(child.stderr),
    readStreamText(child.stdout),
  ]);

  if (exitCode !== 0) {
    throw new Error(`Smoke script failed with exit code ${exitCode}: ${stderrText.trim() || stdoutText.trim()}`);
  }

  return JSON.parse(stdoutText.trim()) as SmokeSummary;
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
  "phase 7 deployed smoke prep validates health, auth, admin, and realtime surfaces",
  async () => {
    const summary = await runSmoke(["--base-url", baseUrl, "--cleanup"]);

    tracker.userIds.add(summary.auth.userId);
    tracker.teamIds.add(summary.ids.teamId);
    tracker.changeIds.add(summary.realtime.changeId);
    for (const auditId of summary.admin.auditIds) {
      tracker.auditIds.add(auditId);
    }
    taskIds.add(summary.ids.taskId);

    expect(summary.health.status).toBe(200);
    expect(summary.health.ok).toBe(true);
    expect(summary.app.status).toBe(200);
    expect(summary.app.contentType).toContain("text/html");
    expect(summary.app.hasBootstrapText).toBe(true);
    expect(summary.auth.projectCount).toBeGreaterThanOrEqual(1);
    expect(summary.auth.teamCount).toBeGreaterThanOrEqual(1);
    expect(summary.auth.sessionTokenIssued).toBe(true);
    expect(summary.admin.auditIds.length).toBe(4);
    expect(summary.realtime.messageType).toBe("task.changed");
    expect(summary.realtime.watermark).toBe(summary.realtime.changeId);
    expect(summary.cleanup.archived).toBe(true);
  },
  20000,
);
