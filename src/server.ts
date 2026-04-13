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

export type AppServer = {
  app: Hono;
  hub: RealtimeHub;
  server: Bun.Server<SocketState>;
  shutdown: (closeDatabase?: boolean) => Promise<void>;
};

export async function startAppServer(
  options: {
    port?: number;
    hub?: RealtimeHub;
    closeDatabaseOnShutdown?: boolean;
  } = {},
): Promise<AppServer> {
  const hub = options.hub ?? new RealtimeHub();
  const closeDatabaseOnShutdown = options.closeDatabaseOnShutdown ?? false;

  await hub.startPolling();

  const app = new Hono();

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
    port: options.port ?? config.PORT,
    fetch(req, server) {
      const url = new URL(req.url);

      if (url.pathname === "/ws") {
        const upgraded = server.upgrade(req, {
          data: {
            connectionId: crypto.randomUUID(),
            subscriptions: new Map(),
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
        void hub.handleMessage(ws, message);
      },
      close(ws) {
        hub.removeConnection(ws);
      },
    },
  });

  async function shutdown(closeDatabase = closeDatabaseOnShutdown) {
    server.stop(true);
    hub.stopPolling();

    if (closeDatabase) {
      await closeDb();
    }
  }

  return {
    app,
    hub,
    server,
    shutdown,
  };
}
