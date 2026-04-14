import { Hono } from "hono";
import { getCookie } from "hono/cookie";

import { authenticateSessionToken, parseBearerToken, type AuthenticatedSession } from "./auth.ts";
import { registerControlPlaneRoutes } from "./control-plane.ts";
import { config } from "./config.ts";
import { closeDb, listChangesAfter } from "./db.ts";
import { RealtimeHub, type SocketState } from "./realtime.ts";
import { RuntimeError } from "./runtime/errors.ts";
import {
  createRequestId,
  isRuntimeError,
  runtime,
  runtimeErrorResponse,
  runtimeNames,
  type RuntimeRequestOptions,
} from "./runtime/index.ts";

declare module "hono" {
  interface ContextVariableMap {
    requestId: string;
    auth: AuthenticatedSession | null;
  }
}

export type AppServer = {
  app: Hono;
  hub: RealtimeHub;
  server: Bun.Server<SocketState>;
  shutdown: (closeDatabase?: boolean) => Promise<void>;
};

function requireAuth(auth: AuthenticatedSession | null) {
  if (!auth) {
    throw new RuntimeError("forbidden", "Valid session required.", 403);
  }

  return auth;
}

function buildRuntimeOptions(
  requestId: string,
  auth: AuthenticatedSession | null,
): RuntimeRequestOptions {
  return {
    requestId,
    actor: auth?.actor,
  };
}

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

    const authorization = c.req.header("authorization");
    const bearerToken = parseBearerToken(authorization);
    const sessionToken = bearerToken ?? getCookie(c, "xerium_session") ?? null;
    const auth = sessionToken ? await authenticateSessionToken(sessionToken) : null;
    c.set("auth", auth);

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

  app.post("/api/setup/bootstrap", async (c) => {
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.authBootstrap,
      body,
      {
        requestId: c.get("requestId"),
      },
    );
    return c.json(result, 201);
  });

  app.post("/api/auth/dev/sign-in", async (c) => {
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.authDevSignIn,
      body,
      {
        requestId: c.get("requestId"),
      },
    );
    return c.json(result, 201);
  });

  app.get("/api/auth/me", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const result = await runtime.executeQuery(
      runtimeNames.queries.authCurrentUser,
      {},
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.get("/api/projects/:projectId", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const result = await runtime.executeQuery(
      runtimeNames.queries.projectsGetAccessible,
      {
        projectId: c.req.param("projectId"),
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.get("/api/projects/:projectId/console", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const result = await runtime.executeQuery(
      runtimeNames.queries.projectsConsole,
      {
        projectId: c.req.param("projectId"),
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/teams/:teamId/projects", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsCreate,
      {
        teamId: c.req.param("teamId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result, 201);
  });

  app.patch("/api/projects/:projectId", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsUpdate,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/projects/:projectId/lifecycle", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsLifecycleSet,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/projects/:projectId/memberships", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsMembersAdd,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result, 201);
  });

  app.patch("/api/projects/:projectId/memberships/:userId", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsMembersSetRole,
      {
        projectId: c.req.param("projectId"),
        userId: c.req.param("userId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/auth/sessions/revoke", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.authSessionsRevoke,
      body,
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/projects/:projectId/auth-providers", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsAuthProvidersUpsert,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result);
  });

  app.post("/api/projects/:projectId/api-keys", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsApiKeysCreate,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result, 201);
  });

  app.post("/api/projects/:projectId/service-accounts", async (c) => {
    const auth = requireAuth(c.get("auth"));
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.projectsServiceAccountsCreate,
      {
        projectId: c.req.param("projectId"),
        ...body,
      },
      buildRuntimeOptions(c.get("requestId"), auth),
    );
    return c.json(result, 201);
  });

  app.get("/api/tasks", async (c) => {
    const limitRaw = c.req.query("limit");
    const limit = limitRaw === undefined ? undefined : Number(limitRaw);
    const result = await runtime.executeQuery(
      runtimeNames.queries.tasksList,
      { limit },
      buildRuntimeOptions(c.get("requestId"), c.get("auth")),
    );
    return c.json(result);
  });

  app.post("/api/tasks", async (c) => {
    const body = await c.req.json();
    const result = await runtime.executeMutation(
      runtimeNames.mutations.tasksCreate,
      body,
      buildRuntimeOptions(c.get("requestId"), c.get("auth")),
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

  registerControlPlaneRoutes(app);

  app.onError((error, c) => {
    if (!isRuntimeError(error) || error.status >= 500) {
      console.error("request failed", error);
    }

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
