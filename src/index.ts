import { Hono } from "hono";

import { config } from "./config.ts";
import { closeDb, listChangesAfter } from "./db.ts";
import { RealtimeHub, type SocketState } from "./realtime.ts";
import {
  createRequestId,
  runtime,
  runtimeErrorResponse,
  runtimeNames,
} from "./runtime/index.ts";

declare module "hono" {
  interface ContextVariableMap {
    requestId: string;
  }
}

const app = new Hono();
const hub = new RealtimeHub();

hub.startPolling();

app.use("*", async (c, next) => {
  const requestId = createRequestId(c.req.header("x-request-id"));
  c.set("requestId", requestId);
  await next();
});

app.get("/health", async (c) => {
  try {
    await listChangesAfter(0, 1);
    return c.json({ ok: true, requestId: c.get("requestId") });
  } catch (error) {
    console.error("health check failed", error);
    return c.json(
      {
        ok: false,
        error: "database_unavailable",
        requestId: c.get("requestId"),
      },
      503,
    );
  }
});

app.get("/api/tasks", async (c) => {
  const limitRaw = c.req.query("limit");
  const limit = limitRaw === undefined ? undefined : Number(limitRaw);
  const result = await runtime.executeQuery(
    runtimeNames.queries.tasksList,
    { limit },
    {
      requestId: c.get("requestId"),
    },
  );
  return c.json(result);
});

app.post("/api/tasks", async (c) => {
  const body = await c.req.json();
  const result = await runtime.executeMutation(
    runtimeNames.mutations.tasksCreate,
    body,
    {
      requestId: c.get("requestId"),
    },
  );
  return c.json(result, 201);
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
  const response = runtimeErrorResponse(error, c.get("requestId"));
  return c.json(response.body, response.status);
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
