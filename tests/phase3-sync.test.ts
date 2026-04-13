import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";

import { closeDb, sql } from "../src/db.ts";
import {
  syncMessageSchema,
  type SyncMessage,
} from "../src/contracts.ts";
import { startAppServer, type AppServer } from "../src/server.ts";

const schemaFile = Bun.file(new URL("../src/db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();

const createdTaskIds = new Set<string>();

let appServer: AppServer;
let baseUrl = "";
let wsUrl = "";

function toText(data: MessageEvent["data"]) {
  if (typeof data === "string") {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }

  return String(data);
}

async function waitForOpen(ws: WebSocket) {
  if (ws.readyState === WebSocket.OPEN) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("WebSocket open timeout."));
    }, 5_000);

    ws.addEventListener(
      "open",
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );

    ws.addEventListener(
      "error",
      (event) => {
        clearTimeout(timeout);
        reject(event);
      },
      { once: true },
    );
  });
}

function createSyncClient() {
  const ws = new WebSocket(wsUrl);
  const queue: SyncMessage[] = [];
  const waiters: Array<{
    predicate: (message: SyncMessage) => boolean;
    resolve: (message: SyncMessage) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
  }> = [];

  const pump = () => {
    for (let index = 0; index < queue.length; index += 1) {
      const message = queue[index]!;
      const waiterIndex = waiters.findIndex((waiter) => waiter.predicate(message));

      if (waiterIndex === -1) {
        continue;
      }

      const [waiter] = waiters.splice(waiterIndex, 1);

      if (!waiter) {
        continue;
      }

      clearTimeout(waiter.timeout);
      queue.splice(index, 1);
      waiter.resolve(message);
      index -= 1;
    }
  };

  ws.addEventListener("message", (event) => {
    const message = syncMessageSchema.parse(JSON.parse(toText(event.data)));
    queue.push(message);
    pump();
  });

  async function waitFor(
    predicate: (message: SyncMessage) => boolean,
    timeoutMs = 5_000,
  ) {
    pump();

    const existing = queue.find(predicate);

    if (existing) {
      queue.splice(queue.indexOf(existing), 1);
      return existing;
    }

    return new Promise<SyncMessage>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("WebSocket message timeout."));
      }, timeoutMs);

      waiters.push({
        predicate,
        resolve,
        reject,
        timeout,
      });
    });
  }

  return {
    ws,
    async connect() {
      await waitForOpen(ws);
    },
    send(payload: unknown) {
      ws.send(JSON.stringify(payload));
    },
    waitFor,
    close() {
      ws.close();
    },
  };
}

async function createTask(title: string) {
  const response = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ title }),
  });

  const body = await response.json();

  if (!response.ok) {
    throw new Error(`Task create failed: ${JSON.stringify(body)}`);
  }

  createdTaskIds.add(body.task.id);
  return body as {
    task: { id: string; title: string };
    change: { changeId: number };
  };
}

beforeAll(async () => {
  await sql.unsafe(schemaSql);
  appServer = await startAppServer({ port: 0 });
  baseUrl = `http://127.0.0.1:${appServer.server.port}`;
  wsUrl = `ws://127.0.0.1:${appServer.server.port}/ws`;
});

afterEach(async () => {
  for (const taskId of createdTaskIds) {
    await sql`
      delete from audit_records
      where resource_type = 'task'
        and resource_id = ${taskId}
    `;
    await sql`
      delete from change_log
      where entity_type = 'task'
        and entity_id = ${taskId}
    `;
    await sql`
      delete from tasks
      where id = ${taskId}
    `;
  }

  createdTaskIds.clear();
});

afterAll(async () => {
  await appServer.shutdown(false);
  await closeDb();
});

test("phase 3 e2e delivers live task change after subscribe", async () => {
  const client = createSyncClient();
  await client.connect();

  const ready = await client.waitFor(
    (message) => message.type === "ready",
  );

  expect(ready.type).toBe("ready");

  client.send({
    type: "subscribe",
    channel: "tasks",
    after: ready.serverWatermark,
  });

  const subscribed = await client.waitFor(
    (message) => message.type === "subscribed",
  );

  expect(subscribed.type).toBe("subscribed");
  expect(subscribed.replayed).toBe(0);

  const created = await createTask("phase3 live task");

  const changed = await client.waitFor(
    (message) =>
      message.type === "task.changed" &&
      message.change.entityId === created.task.id,
  );

  expect(changed.type).toBe("task.changed");
  expect(changed.delivery).toBe("live");
  expect(changed.change.changeId).toBe(created.change.changeId);
  expect(changed.watermark).toBe(created.change.changeId);

  client.close();
});

test("phase 3 replay returns missed changes in order on first subscribe", async () => {
  const created = await createTask("phase3 replay task");
  const client = createSyncClient();
  await client.connect();
  await client.waitFor((message) => message.type === "ready");

  client.send({
    type: "subscribe",
    channel: "tasks",
    after: created.change.changeId - 1,
  });

  const replayed = await client.waitFor(
    (message) =>
      message.type === "task.changed" &&
      message.delivery === "replay" &&
      message.change.entityId === created.task.id,
  );
  const subscribed = await client.waitFor(
    (message) => message.type === "subscribed",
  );

  expect(replayed.type).toBe("task.changed");
  expect(replayed.change.changeId).toBe(created.change.changeId);
  expect(subscribed.type).toBe("subscribed");
  expect(subscribed.replayed).toBe(1);
  expect(subscribed.after).toBeGreaterThanOrEqual(created.change.changeId);

  client.close();
});

test("phase 3 reconnect path replays change created while socket disconnected", async () => {
  const clientA = createSyncClient();
  await clientA.connect();
  const readyA = await clientA.waitFor((message) => message.type === "ready");

  clientA.send({
    type: "subscribe",
    channel: "tasks",
    after: readyA.type === "ready" ? readyA.serverWatermark : 0,
  });

  const subscribedA = await clientA.waitFor(
    (message) => message.type === "subscribed",
  );

  expect(subscribedA.type).toBe("subscribed");
  clientA.close();

  const createdWhileOffline = await createTask("phase3 reconnect task");

  const clientB = createSyncClient();
  await clientB.connect();
  await clientB.waitFor((message) => message.type === "ready");

  clientB.send({
    type: "subscribe",
    channel: "tasks",
    after: subscribedA.after,
  });

  const replayed = await clientB.waitFor(
    (message) =>
      message.type === "task.changed" &&
      message.delivery === "replay" &&
      message.change.entityId === createdWhileOffline.task.id,
  );
  const subscribedB = await clientB.waitFor(
    (message) => message.type === "subscribed",
  );

  expect(replayed.type).toBe("task.changed");
  expect(replayed.change.changeId).toBe(createdWhileOffline.change.changeId);
  expect(subscribedB.type).toBe("subscribed");
  expect(subscribedB.replayed).toBe(1);

  clientB.close();
});

test("phase 3 live delivery preserves ascending watermark order under burst writes", async () => {
  const client = createSyncClient();
  await client.connect();
  const ready = await client.waitFor((message) => message.type === "ready");

  client.send({
    type: "subscribe",
    channel: "tasks",
    after: ready.type === "ready" ? ready.serverWatermark : 0,
  });

  await client.waitFor((message) => message.type === "subscribed");

  const created = await Promise.all([
    createTask("phase3 burst task 1"),
    createTask("phase3 burst task 2"),
    createTask("phase3 burst task 3"),
  ]);
  const expectedTaskIds = new Set(created.map((item) => item.task.id));
  const received: Array<{ changeId: number; entityId: string }> = [];

  while (received.length < created.length) {
    const message = await client.waitFor(
      (candidate) =>
        candidate.type === "task.changed" &&
        candidate.delivery === "live" &&
        expectedTaskIds.has(candidate.change.entityId),
    );

    if (message.type === "task.changed") {
      received.push({
        changeId: message.change.changeId,
        entityId: message.change.entityId,
      });
    }
  }

  const receivedIds = received.map((item) => item.changeId);
  const sortedIds = [...receivedIds].sort((left, right) => left - right);

  expect(receivedIds).toEqual(sortedIds);
  expect(new Set(received.map((item) => item.entityId)).size).toBe(created.length);

  client.close();
});
