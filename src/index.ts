import { Hono } from "hono";

import { config } from "./config.ts";
import { createTaskInputSchema } from "./contracts.ts";
import { closeDb, createTask, listChangesAfter, listTasks } from "./db.ts";
import { RealtimeHub, type SocketState } from "./realtime.ts";

const app = new Hono();
const hub = new RealtimeHub();

hub.startPolling();

app.get("/health", async (c) => {
  try {
    await listChangesAfter(0, 1);
    return c.json({ ok: true });
  } catch (error) {
    console.error("health check failed", error);
    return c.json({ ok: false, error: "database_unavailable" }, 503);
  }
});

app.get("/api/tasks", async (c) => {
  const tasks = await listTasks();
  return c.json({ tasks });
});

app.post("/api/tasks", async (c) => {
  const body = await c.req.json();
  const parsed = createTaskInputSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        error: "invalid_body",
        issues: parsed.error.flatten(),
      },
      400,
    );
  }

  const change = await createTask(parsed.data);
  return c.json({ change }, 201);
});

app.get("/api/changes", async (c) => {
  const afterRaw = c.req.query("after") ?? "0";
  const after = Number(afterRaw);

  if (!Number.isInteger(after) || after < 0) {
    return c.json({ error: "invalid_after" }, 400);
  }

  const changes = await listChangesAfter(after);
  return c.json({ changes });
});

app.onError((error, c) => {
  console.error("request failed", error);
  return c.json({ error: "internal_error" }, 500);
});

const server = Bun.serve<SocketState>({
  port: config.PORT,
  fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req, {
        data: {
          channels: new Set(),
        },
      });

      if (upgraded) {
        return;
      }

      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    return app.fetch(req);
  },
  websocket: {
    open(ws) {
      hub.addConnection(ws);
    },
    message(ws, message) {
      hub.handleMessage(ws, message);
    },
    close(ws) {
      hub.removeConnection(ws);
    },
  },
});

console.log(`XERIUM day-1 server listening on http://localhost:${server.port}`);

async function shutdown() {
  console.log("Shutting down...");
  hub.stopPolling();
  await closeDb();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

