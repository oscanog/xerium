import { createClient } from "../src/sdk/index.ts";

function usage() {
  return [
    "XERIUM deployed smoke",
    "",
    "Required:",
    "  --base-url <url>",
    "",
    "Optional:",
    "  --email <email>",
    "  --display-name <name>",
    "  --team-slug <slug>",
    "  --team-name <name>",
    "  --project-slug <slug>",
    "  --project-name <name>",
    "  --timeout-ms <number>",
    "  --cleanup",
  ].join("\n");
}

function parseArgs(argv: string[]) {
  const flags: Record<string, string> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]!;

    if (!value.startsWith("--")) {
      continue;
    }

    const key = value.slice(2);
    const next = argv[index + 1];

    if (!next || next.startsWith("--")) {
      flags[key] = "true";
      continue;
    }

    flags[key] = next;
    index += 1;
  }

  return flags;
}

function requireFlag(flags: Record<string, string>, key: string) {
  const value = flags[key];

  if (!value) {
    throw new Error(`Missing required flag --${key}`);
  }

  return value;
}

function trimBaseUrl(value: string) {
  return value.replace(/\/+$/, "");
}

function randomSlug(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function readJson<T>(response: Response) {
  return response.json() as Promise<T>;
}

async function main() {
  const flags = parseArgs(Bun.argv.slice(2));
  const baseUrl = trimBaseUrl(requireFlag(flags, "base-url"));
  const suffix = crypto.randomUUID().slice(0, 8);
  const timeoutMs = Number(flags["timeout-ms"] ?? 10000);
  const cleanup = flags["cleanup"] === "true";

  if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) {
    throw new Error("Expected --timeout-ms to be a number >= 1000.");
  }

  const email = flags["email"] ?? `${randomSlug("smoke-owner")}@example.com`;
  const displayName = flags["display-name"] ?? `Smoke Owner ${suffix}`;
  const teamSlug = flags["team-slug"] ?? randomSlug("smoke-team");
  const teamName = flags["team-name"] ?? `Smoke Team ${suffix}`;
  const projectSlug = flags["project-slug"] ?? randomSlug("smoke-project");
  const projectName = flags["project-name"] ?? `Smoke Project ${suffix}`;

  const healthResponse = await fetch(`${baseUrl}/health`);
  const healthBody = await readJson<{ ok: boolean }>(healthResponse);

  if (healthResponse.status !== 200 || healthBody.ok !== true) {
    throw new Error(`Health check failed with status ${healthResponse.status}.`);
  }

  const appResponse = await fetch(`${baseUrl}/app`);
  const appBody = await appResponse.text();
  const appContentType = appResponse.headers.get("content-type") ?? "";

  if (appResponse.status !== 200 || !appContentType.includes("text/html")) {
    throw new Error(`Control-plane landing check failed with status ${appResponse.status}.`);
  }

  const client = createClient({ baseUrl });
  const bootstrap = await client.auth.bootstrap({
    displayName,
    email,
    projectName,
    projectSlug,
    teamName,
    teamSlug,
  });

  const currentUser = await client.auth.currentUser();
  const consoleState = await client.projects.console({ projectId: bootstrap.project.id });

  if (!consoleState.access.canRead) {
    throw new Error("Console access check failed.");
  }

  const provider = await client.projects.upsertAuthProvider({
    config: {
      allowPasswordless: true,
      smokeCheck: true,
    },
    policyNote: "Phase 7 deployed smoke prep review.",
    projectId: bootstrap.project.id,
    provider: "dev",
    reviewed: true,
    status: "active",
  });

  const apiKey = await client.projects.createApiKey({
    name: `Smoke Deploy Bot ${suffix}`,
    projectId: bootstrap.project.id,
    scopes: ["deploy:write", "logs:read"],
  });

  const serviceAccount = await client.projects.createServiceAccount({
    description: "Smoke validation worker.",
    name: `Smoke Worker ${suffix}`,
    projectId: bootstrap.project.id,
    scopes: ["deploy:write"],
    slug: randomSlug("smoke-worker"),
  });

  const subscription = await client.tasks.subscribe({ after: 0 });
  let archived = false;

  try {
    const created = await client.tasks.create({
      status: "open",
      title: `Smoke Task ${suffix}`,
    });

    const changed = await subscription.waitFor(
      (message) => message.type === "task.changed" && message.change.entityId === created.task.id,
      { timeoutMs },
    );

    const tasks = await client.tasks.list({ limit: 20 });

    if (!tasks.tasks.some((task) => task.id === created.task.id)) {
      throw new Error("Task list did not include smoke-created task.");
    }

    if (cleanup) {
      await client.projects.setLifecycle({
        projectId: bootstrap.project.id,
        reason: "Phase 7 deployed smoke cleanup archive.",
        status: "archived",
      });
      archived = true;
    }

    console.log(
      JSON.stringify(
        {
          admin: {
            auditIds: [bootstrap.auditId, provider.auditId, apiKey.auditId, serviceAccount.auditId],
            providerId: provider.authProvider.id,
            serviceAccountId: serviceAccount.serviceAccount.id,
          },
          app: {
            contentType: appContentType,
            hasBootstrapText: appBody.includes("Bring The Console Online"),
            status: appResponse.status,
          },
          auth: {
            email: currentUser.user.email,
            projectCount: currentUser.projects.length,
            sessionTokenIssued: Boolean(client.getSessionToken()),
            teamCount: currentUser.teams.length,
            userId: bootstrap.user.id,
          },
          cleanup: {
            archived,
          },
          health: {
            ok: healthBody.ok,
            status: healthResponse.status,
          },
          ids: {
            projectId: bootstrap.project.id,
            taskId: created.task.id,
            teamId: bootstrap.team.id,
          },
          realtime: {
            changeId: created.change.changeId,
            messageType: changed.type,
            watermark: changed.watermark,
          },
        },
        null,
        2,
      ),
    );
  } finally {
    subscription.close();
  }
}

await main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  console.error(usage());
  process.exit(1);
});
